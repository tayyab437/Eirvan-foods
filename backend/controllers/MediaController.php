<?php
declare(strict_types=1);

namespace Eirvan\Controllers;

use Eirvan\Middleware\AuthMiddleware;
use Eirvan\Middleware\RateLimitMiddleware;
use Eirvan\Services\FirestoreService;
use Eirvan\Services\LoggerService;
use Eirvan\Validators\RequestValidator;

/**
 * Admin-authenticated catalog image upload, WebP optimization,
 * replacement, and safe orphan cleanup stored on IONOS webspace (/public_html/uploads/products).
 */
final class MediaController
{
    public const MAX_FILE_BYTES = 5_242_880; // 5 MB
    public const MIN_DIMENSION = 120;
    public const MAX_DIMENSION = 4096;
    public const MAX_PIXELS = 16_777_216;
    public const OUTPUT_MAX_EDGE = 1600;
    public const URL_PREFIX = '/uploads/products/';

    private const ALLOWED_MIME_EXT = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    public function __construct(
        private string $uploadsDir,
        private FirestoreService $firestore,
        private AuthMiddleware $auth,
        private RateLimitMiddleware $rateLimit,
        private LoggerService $logger
    ) {}

    public function uploadProductImage(): array
    {
        $admin = $this->auth->requireAdmin();
        $this->rateLimit->enforce('media_upload', 30, 600);

        if (empty($_FILES['image']) || !is_array($_FILES['image'])) {
            return ['status' => 422, 'body' => ['success' => false, 'error' => 'Please select an image file to upload.']];
        }

        $file = $_FILES['image'];
        $uploadError = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($uploadError !== UPLOAD_ERR_OK) {
            return ['status' => 422, 'body' => ['success' => false, 'error' => $this->describeUploadError($uploadError)]];
        }

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            return ['status' => 400, 'body' => ['success' => false, 'error' => 'Invalid uploaded image payload.']];
        }

        $reportedSize = (int) ($file['size'] ?? 0);
        $actualSize = @filesize($tmpPath);
        if ($reportedSize <= 0 || !is_int($actualSize) || $actualSize <= 0 || $actualSize > self::MAX_FILE_BYTES) {
            return ['status' => 413, 'body' => ['success' => false, 'error' => 'Image file must be between 1 byte and 5 MB.']];
        }

        $detectedMime = $this->detectMime($tmpPath);
        if (!isset(self::ALLOWED_MIME_EXT[$detectedMime])) {
            return [
                'status' => 415,
                'body' => ['success' => false, 'error' => 'Only JPEG, PNG, and WebP images are permitted.'],
            ];
        }

        $imageInfo = @getimagesize($tmpPath);
        if (!is_array($imageInfo) || empty($imageInfo[0]) || empty($imageInfo[1])) {
            return ['status' => 422, 'body' => ['success' => false, 'error' => 'Uploaded file is not a valid raster image.']];
        }

        $width = (int) $imageInfo[0];
        $height = (int) $imageInfo[1];
        $infoMime = strtolower((string) ($imageInfo['mime'] ?? ''));
        if ($infoMime !== '' && $infoMime !== $detectedMime) {
            return ['status' => 422, 'body' => ['success' => false, 'error' => 'Image header mismatch detected.']];
        }

        if (
            $width < self::MIN_DIMENSION
            || $height < self::MIN_DIMENSION
            || $width > self::MAX_DIMENSION
            || $height > self::MAX_DIMENSION
            || ($width * $height) > self::MAX_PIXELS
        ) {
            return [
                'status' => 422,
                'body' => [
                    'success' => false,
                    'error' => sprintf(
                        'Image dimensions must be between %dx%d px and %dx%d px.',
                        self::MIN_DIMENSION,
                        self::MIN_DIMENSION,
                        self::MAX_DIMENSION,
                        self::MAX_DIMENSION
                    ),
                ],
            ];
        }

        if (!$this->ensureUploadDirectory()) {
            $this->logger->error('uploads_dir_unwritable', ['dir' => basename($this->uploadsDir)]);
            return ['status' => 500, 'body' => ['success' => false, 'error' => 'Server image storage directory is not writable.']];
        }

        $rawLabel = RequestValidator::cleanString($_POST['label'] ?? 'product', 40);
        $safePrefix = trim(preg_replace('/[^a-z0-9\-]+/', '-', strtolower($rawLabel)) ?? '', '-');
        if ($safePrefix === '') {
            $safePrefix = 'product';
        }
        $safePrefix = substr($safePrefix, 0, 32);

        $randomSuffix = bin2hex(random_bytes(5));
        $stamp = gmdate('YmdHis');
        $nativeExt = self::ALLOWED_MIME_EXT[$detectedMime];

        $savedFilename = '';
        $savedPath = '';
        $finalWidth = $width;
        $finalHeight = $height;
        $finalFormat = $nativeExt;

        // Optimize to WebP via GD when supported (no deprecated imagedestroy() for PHP 8.5 compatibility)
        $webpCandidate = "{$safePrefix}-{$stamp}-{$randomSuffix}.webp";
        $webpPath = rtrim($this->uploadsDir, '/') . '/' . $webpCandidate;
        $webpResult = $this->tryConvertToWebp($tmpPath, $detectedMime, $width, $height, $webpPath);

        if ($webpResult !== null) {
            $savedFilename = $webpCandidate;
            $savedPath = $webpPath;
            $finalWidth = $webpResult['width'];
            $finalHeight = $webpResult['height'];
            $finalFormat = 'webp';
        } else {
            $nativeFilename = "{$safePrefix}-{$stamp}-{$randomSuffix}.{$nativeExt}";
            $nativePath = rtrim($this->uploadsDir, '/') . '/' . $nativeFilename;
            if (!@move_uploaded_file($tmpPath, $nativePath)) {
                return ['status' => 500, 'body' => ['success' => false, 'error' => 'Unable to store uploaded image on server.']];
            }
            $savedFilename = $nativeFilename;
            $savedPath = $nativePath;
        }

        @chmod($savedPath, 0644);
        $finalBytes = (int) (@filesize($savedPath) ?: $actualSize);
        $newUrl = self::URL_PREFIX . $savedFilename;

        // Safe optional cleanup of replaced local upload URL if caller requested replacement
        $previousUrl = RequestValidator::cleanString($_POST['previousUrl'] ?? '', 500);
        $replacePrevious = filter_var($_POST['replacePrevious'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $excludingDocId = RequestValidator::cleanString($_POST['docId'] ?? '', 128);
        $deletedPrevious = false;
        if ($replacePrevious && $previousUrl !== '' && $previousUrl !== $newUrl) {
            $deletedPrevious = $this->deleteManagedUrlIfUnused($previousUrl, $excludingDocId !== '' ? $excludingDocId : null);
        }

        $this->logger->info('product_image_uploaded', [
            'filename' => $savedFilename,
            'format' => $finalFormat,
            'sizeBytes' => $finalBytes,
            'adminUid' => $admin['uid'],
            'deletedPrevious' => $deletedPrevious,
        ]);

        return [
            'status' => 201,
            'body' => [
                'success' => true,
                'imageUrl' => $newUrl,
                'width' => $finalWidth,
                'height' => $finalHeight,
                'sizeBytes' => $finalBytes,
                'format' => $finalFormat,
                'deletedPrevious' => $deletedPrevious,
            ],
        ];
    }

    public function deleteProductImageAdmin(array $input): array
    {
        $admin = $this->auth->requireAdmin();
        $url = RequestValidator::cleanString($input['imageUrl'] ?? '', 500);
        $excludingDocId = RequestValidator::cleanString($input['docId'] ?? '', 128);

        if (!$this->isManagedProductImageUrl($url)) {
            return [
                'status' => 422,
                'body' => ['success' => false, 'error' => 'Only managed /uploads/products/ images can be deleted here.'],
            ];
        }

        $collectionHint = RequestValidator::cleanString($input['collection'] ?? '', 40);
        $validCollection = in_array($collectionHint, ['products', 'categories', 'shahi_boxes', 'shahi_ingredients'], true)
            ? $collectionHint
            : null;

        try {
            $stillReferenced = $this->isUrlStillReferenced(
                $url,
                $excludingDocId !== '' ? $excludingDocId : null,
                $validCollection
            );
        } catch (\Throwable $e) {
            $this->logger->warning('product_image_ref_check_failed', ['url' => $url, 'error' => $e->getMessage()]);
            return [
                'status' => 503,
                'body' => ['success' => false, 'error' => 'Unable to verify image references safely. Deletion skipped.'],
            ];
        }

        if ($stillReferenced) {
            return [
                'status' => 409,
                'body' => ['success' => false, 'error' => 'Image is still referenced by an active catalog item.'],
            ];
        }

        $deleted = $this->unlinkManagedUrl($url);
        $this->logger->info('product_image_deleted', [
            'url' => $url,
            'deleted' => $deleted,
            'adminUid' => $admin['uid'],
        ]);

        return [
            'status' => 200,
            'body' => [
                'success' => true,
                'deleted' => $deleted,
            ],
        ];
    }

    public function isManagedProductImageUrl(string $url): bool
    {
        if (str_contains($url, '..') || str_contains($url, '\\')) {
            return false;
        }
        return preg_match('#^/uploads/products/[a-zA-Z0-9][a-zA-Z0-9._\-]{4,140}\.(?:webp|jpe?g|png)$#', $url) === 1;
    }

    public function deleteManagedUrlIfUnused(
        string $url,
        ?string $excludingDocId = null,
        ?string $excludingCollection = null
    ): bool {
        if (!$this->isManagedProductImageUrl($url)) {
            return false;
        }
        try {
            if ($this->isUrlStillReferenced($url, $excludingDocId, $excludingCollection)) {
                return false;
            }
        } catch (\Throwable) {
            return false;
        }
        return $this->unlinkManagedUrl($url);
    }

    public function cleanupAbandonedUrls(
        array $candidateUrls,
        ?string $excludingDocId = null,
        ?string $excludingCollection = null
    ): void {
        foreach (array_unique($candidateUrls) as $url) {
            if (is_string($url) && $url !== '') {
                $this->deleteManagedUrlIfUnused($url, $excludingDocId, $excludingCollection);
            }
        }
    }

    private function unlinkManagedUrl(string $url): bool
    {
        if (!$this->isManagedProductImageUrl($url)) {
            return false;
        }
        $base = realpath($this->uploadsDir);
        if ($base === false || !is_dir($base)) {
            return false;
        }
        $filename = basename($url);
        if ($filename === '' || $filename === '.' || $filename === '..') {
            return false;
        }
        $target = $base . DIRECTORY_SEPARATOR . $filename;
        if (is_link($target)) {
            return false;
        }
        $realTarget = realpath($target);
        if ($realTarget === false || !str_starts_with($realTarget, $base . DIRECTORY_SEPARATOR) || !is_file($realTarget)) {
            return false;
        }
        return @unlink($realTarget);
    }

    private function isUrlStillReferenced(
        string $url,
        ?string $excludingDocId = null,
        ?string $excludingCollection = null
    ): bool {
        $collections = ['products', 'categories', 'shahi_boxes', 'shahi_ingredients'];
        foreach ($collections as $col) {
            $pageToken = null;
            for ($page = 0; $page < 50; $page++) {
                $res = $this->firestore->listCollection($col, 200, $pageToken);
                foreach ($res['documents'] as $doc) {
                    $docId = (string) ($doc['id'] ?? $doc['_docId'] ?? '');
                    if (
                        $excludingDocId !== null
                        && $docId === $excludingDocId
                        && ($excludingCollection === null || $col === $excludingCollection)
                    ) {
                        continue;
                    }
                    if (($doc['imageUrl'] ?? '') === $url || ($doc['image'] ?? '') === $url) {
                        return true;
                    }
                    foreach ((array) ($doc['galleryImages'] ?? []) as $galleryUrl) {
                        if ($galleryUrl === $url) {
                            return true;
                        }
                    }
                }
                $pageToken = $res['nextPageToken'] ?? null;
                if ($pageToken === null || $pageToken === '') {
                    break;
                }
            }
            if ($pageToken !== null && $pageToken !== '') {
                throw new \RuntimeException('Incomplete catalog scan for collection ' . $col . '.');
            }
        }
        return false;
    }

    private function detectMime(string $tmpPath): string
    {
        if (class_exists(\finfo::class)) {
            $finfo = new \finfo(FILEINFO_MIME_TYPE);
            $mime = $finfo->file($tmpPath);
            if (is_string($mime) && $mime !== '') {
                return strtolower(trim($mime));
            }
        }
        $info = @getimagesize($tmpPath);
        return is_array($info) ? strtolower((string) ($info['mime'] ?? '')) : '';
    }

    private function ensureUploadDirectory(): bool
    {
        if (!is_dir($this->uploadsDir)) {
            @mkdir($this->uploadsDir, 0755, true);
        }
        return is_dir($this->uploadsDir) && is_writable($this->uploadsDir);
    }

    /**
     * Converts and optionally downscales raster images to compressed WebP via GD.
     *
     * @return array{width: int, height: int}|null
     */
    private function tryConvertToWebp(string $tmpPath, string $mime, int $width, int $height, string $destPath): ?array
    {
        if (!extension_loaded('gd') || !function_exists('imagewebp')) {
            return null;
        }

        $src = match ($mime) {
            'image/jpeg' => function_exists('imagecreatefromjpeg') ? @imagecreatefromjpeg($tmpPath) : false,
            'image/png' => function_exists('imagecreatefrompng') ? @imagecreatefrompng($tmpPath) : false,
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($tmpPath) : false,
            default => false,
        };

        if ($src === false) {
            return null;
        }

        if ($mime === 'image/png') {
            if (function_exists('imagepalettetotruecolor') && !imageistruecolor($src)) {
                @imagepalettetotruecolor($src);
            }
            imagealphablending($src, true);
            imagesavealpha($src, true);
        }

        $targetW = $width;
        $targetH = $height;
        $maxEdge = max($width, $height);

        $output = $src;
        if ($maxEdge > self::OUTPUT_MAX_EDGE) {
            $ratio = self::OUTPUT_MAX_EDGE / $maxEdge;
            $targetW = max(1, (int) round($width * $ratio));
            $targetH = max(1, (int) round($height * $ratio));
            $resized = imagecreatetruecolor($targetW, $targetH);
            if ($resized !== false) {
                imagealphablending($resized, false);
                imagesavealpha($resized, true);
                $transparent = imagecolorallocatealpha($resized, 0, 0, 0, 127);
                if (is_int($transparent)) {
                    imagefilledrectangle($resized, 0, 0, $targetW, $targetH, $transparent);
                }
                imagecopyresampled($resized, $src, 0, 0, 0, 0, $targetW, $targetH, $width, $height);
                $output = $resized;
            }
        }

        $ok = @imagewebp($output, $destPath, 82);
        unset($src, $output);

        if (!$ok || !is_file($destPath) || (int) @filesize($destPath) <= 0) {
            @unlink($destPath);
            return null;
        }

        return ['width' => $targetW, 'height' => $targetH];
    }

    private function describeUploadError(int $code): string
    {
        return match ($code) {
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'Uploaded image exceeds the allowed 5 MB size limit.',
            UPLOAD_ERR_PARTIAL => 'Image upload was interrupted. Please try again.',
            UPLOAD_ERR_NO_FILE => 'Please choose an image file to upload.',
            default => 'Unable to process uploaded image.',
        };
    }
}
