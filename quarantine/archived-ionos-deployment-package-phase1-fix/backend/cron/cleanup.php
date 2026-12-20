<?php
declare(strict_types=1);

/**
 * Eirvan Foods — Scheduled Maintenance & Orphan Cleanup CLI Script (PHP 8.5)
 *
 * Intended to run strictly via IONOS Cron / SSH CLI, e.g.:
 *   php ~/backend/cron/cleanup.php
 *   php ~/backend/cron/cleanup.php --prune-uploads
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Forbidden: CLI execution only.\n";
    exit(1);
}

$backendRoot = dirname(__DIR__);
require_once $backendRoot . '/services/LoggerService.php';
require_once $backendRoot . '/services/GoogleJwtService.php';
require_once $backendRoot . '/services/FirestoreService.php';

use Eirvan\Services\FirestoreService;
use Eirvan\Services\GoogleJwtService;
use Eirvan\Services\LoggerService;

$config = require $backendRoot . '/config/app.php';
date_default_timezone_set($config['timezone'] ?? 'Asia/Karachi');

$argvList = $_SERVER['argv'] ?? [];
$pruneUploads = in_array('--prune-uploads', $argvList, true);
$now = time();

$summary = [
    'timestamp' => gmdate('c'),
    'rateLimitDeleted' => 0,
    'logsDeleted' => 0,
    'uploadsPruned' => 0,
    'uploadPruneSkipped' => !$pruneUploads,
];

// 1. Clean expired sliding-window rate-limit files older than 2 hours
$rateDir = rtrim((string) $config['cache_dir'], '/') . '/ratelimit';
if (is_dir($rateDir)) {
    $rateFiles = @glob($rateDir . '/*.json');
    if (is_array($rateFiles)) {
        foreach ($rateFiles as $file) {
            if (!is_file($file)) {
                continue;
            }
            $mtime = @filemtime($file);
            if (is_int($mtime) && ($now - $mtime) > 7200) {
                if (@unlink($file)) {
                    $summary['rateLimitDeleted']++;
                }
            }
        }
    }
}

// 2. Prune daily JSON logs older than 30 days
$logsDir = rtrim((string) $config['logs_dir'], '/');
if (is_dir($logsDir)) {
    $logFiles = @glob($logsDir . '/app-*.log');
    if (is_array($logFiles)) {
        foreach ($logFiles as $file) {
            if (!is_file($file)) {
                continue;
            }
            $mtime = @filemtime($file);
            if (is_int($mtime) && ($now - $mtime) > (30 * 86400)) {
                if (@unlink($file)) {
                    $summary['logsDeleted']++;
                }
            }
        }
    }
}

// 3. Optional: prune unreferenced /uploads/products/* files older than 24h when Firestore is accessible
if ($pruneUploads) {
    $uploadsDir = rtrim((string) ($config['uploads_dir'] ?? ''), '/');
    $logger = new LoggerService($logsDir);
    $jwtService = new GoogleJwtService(
        (string) $config['service_account_path'],
        (string) $config['cache_dir'],
        $logger
    );

    if ($uploadsDir !== '' && is_dir($uploadsDir) && $jwtService->isConfigured()) {
        try {
            $firestore = new FirestoreService(
                (string) $config['firebase_project_id'],
                (string) $config['firestore_database_id'],
                $jwtService,
                $logger
            );

            $referenced = [];
            $scanComplete = true;
            $truncatedCollection = null;
            foreach (['products', 'categories', 'shahi_boxes', 'shahi_ingredients'] as $col) {
                $pageToken = null;
                for ($page = 0; $page < 50; $page++) {
                    $res = $firestore->listCollection($col, 200, $pageToken);
                    foreach ($res['documents'] as $doc) {
                        foreach (['imageUrl', 'image'] as $field) {
                            $val = $doc[$field] ?? '';
                            if (is_string($val) && str_starts_with($val, '/uploads/products/')) {
                                $referenced[$val] = true;
                            }
                        }
                        foreach ((array) ($doc['galleryImages'] ?? []) as $gUrl) {
                            if (is_string($gUrl) && str_starts_with($gUrl, '/uploads/products/')) {
                                $referenced[$gUrl] = true;
                            }
                        }
                    }
                    $pageToken = $res['nextPageToken'] ?? null;
                    if ($pageToken === null || $pageToken === '') {
                        break;
                    }
                }
                if ($pageToken !== null && $pageToken !== '') {
                    $scanComplete = false;
                    $truncatedCollection = $col;
                    break;
                }
            }

            if (!$scanComplete) {
                $summary['uploadPruneError'] = 'Catalog scan incomplete; skipped upload pruning.';
                $logger->warning('cron_upload_prune_aborted_incomplete_scan', ['collection' => $truncatedCollection]);
            } else {
                $entries = @scandir($uploadsDir);
                if (is_array($entries)) {
                    foreach ($entries as $entry) {
                        if ($entry === '.' || $entry === '..' || $entry === '.htaccess' || $entry === '.gitkeep') {
                            continue;
                        }
                        if (preg_match('/^[a-zA-Z0-9][a-zA-Z0-9._\-]{4,140}\.(?:webp|jpe?g|png)$/', $entry) !== 1) {
                            continue;
                        }
                        $fullPath = $uploadsDir . '/' . $entry;
                        if (is_link($fullPath) || !is_file($fullPath)) {
                            continue;
                        }
                        $mtime = @filemtime($fullPath);
                        if (!is_int($mtime) || ($now - $mtime) < 86400) {
                            continue;
                        }
                        $url = '/uploads/products/' . $entry;
                        if (!isset($referenced[$url]) && @unlink($fullPath)) {
                            $summary['uploadsPruned']++;
                        }
                    }
                }
            }
        } catch (\Throwable $e) {
            $summary['uploadPruneError'] = 'Firestore check failed; skipped upload pruning.';
            $logger->warning('cron_upload_prune_skipped', ['error' => $e->getMessage()]);
        }
    } else {
        $summary['uploadPruneError'] = 'Uploads directory or service-account.json unavailable.';
    }
}

echo json_encode($summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . PHP_EOL;
