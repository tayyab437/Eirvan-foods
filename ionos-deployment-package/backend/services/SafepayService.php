<?php
declare(strict_types=1);

namespace Eirvan\Services;

use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

/**
 * Safepay Pakistan Server-Side Payment Gateway Client.
 * Aligned strictly to Safepay Checkout v3 + Reporter v1 + Webhooks v2:
 *  - Hosted Checkout: /components?env=...&beacon=...&tbt=...&source=hosted&order_id=...
 *  - Reporter API v1: GET /reporter/api/v1/payments/{tracker}
 *  - Webhooks v2: X-SFPY-SIGNATURE=sha256=<64-hex>, X-SFPY-TIMESTAMP=<UTC RFC 3339>,
 *                 HMAC-SHA256(base64_decode(webhook_secret), "<timestamp>.<raw_body>"),
 *                 X-SFPY-EVENT-ID, X-SFPY-EVENT-TYPE.
 * Written for strict PHP 8.5 compatibility (zero curl_close calls).
 */
final class SafepayService
{
    private const MAX_WEBHOOK_AGE_SECONDS = 300;
    private const RFC3339_UTC_PATTERN = '/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]00:00)$/';

    /** @var callable|null */
    private $httpTransport;

    public function __construct(
        private array $gatewayConfig,
        private LoggerService $logger,
        ?callable $httpTransport = null
    ) {
        $this->httpTransport = $httpTransport;
    }

    public function isConfigured(): bool
    {
        return trim((string) ($this->gatewayConfig['api_key'] ?? '')) !== ''
            && trim((string) ($this->gatewayConfig['v1_secret'] ?? '')) !== ''
            && trim((string) ($this->gatewayConfig['webhook_secret'] ?? '')) !== '';
    }

    public function getEnvironment(): string
    {
        $env = strtolower(trim((string) ($this->gatewayConfig['environment'] ?? 'sandbox')));
        return $env === 'production' ? 'production' : 'sandbox';
    }

    public function getRedirectBaseUrl(): string
    {
        $base = rtrim(trim((string) ($this->gatewayConfig['redirect_base_url'] ?? 'https://www.eirvanfoods.com')), '/');
        return $base !== '' ? $base : 'https://www.eirvanfoods.com';
    }

    /**
     * Converts integer PKR amount to smallest currency unit (paisas).
     */
    public static function toPaisas(int|float $pkrAmount): int
    {
        return max(0, (int) round(((float) $pkrAmount) * 100));
    }

    /**
     * Safely extracts a scalar string from either a primitive value or a Safepay
     * object/map wrapper (e.g. {"key":"order_id","value":"ZDS-..."} or {"token":"ch_..."}).
     * Prevents PHP 8.5 "Array to string conversion" errors during verification.
     */
    public static function extractScalar(mixed $value): string
    {
        if (is_string($value)) {
            return trim($value);
        }
        if (is_int($value) || is_float($value)) {
            return trim((string) $value);
        }
        if (is_array($value)) {
            foreach (['value', 'token', 'id', 'reference'] as $key) {
                if (array_key_exists($key, $value) && (is_string($value[$key]) || is_int($value[$key]) || is_float($value[$key]))) {
                    $candidate = trim((string) $value[$key]);
                    if ($candidate !== '') {
                        return $candidate;
                    }
                }
            }
        }
        return '';
    }

    /**
     * Returns the first non-empty scalar string across candidates without short-circuiting on ''.
     */
    public static function firstNonEmptyString(mixed ...$candidates): string
    {
        foreach ($candidates as $candidate) {
            $extracted = self::extractScalar($candidate);
            if ($extracted !== '') {
                return $extracted;
            }
        }
        return '';
    }

    /**
     * Parses a strict UTC RFC 3339 timestamp (with optional fractional seconds up to nanoseconds).
     */
    public static function parseRfc3339UtcTimestamp(string $timestamp): ?int
    {
        $ts = trim($timestamp);
        if (preg_match(self::RFC3339_UTC_PATTERN, $ts, $m) !== 1) {
            return null;
        }

        $year = (int) $m[1];
        $month = (int) $m[2];
        $day = (int) $m[3];
        $hour = (int) $m[4];
        $minute = (int) $m[5];
        $second = (int) $m[6];

        if (!checkdate($month, $day, $year) || $hour > 23 || $minute > 59 || $second > 59) {
            return null;
        }

        $normalized = sprintf('%04d-%02d-%02dT%02d:%02d:%02dZ', $year, $month, $day, $hour, $minute, $second);
        $dt = DateTimeImmutable::createFromFormat('Y-m-d\TH:i:s\Z', $normalized, new DateTimeZone('UTC'));
        if ($dt === false || $dt->format('Y-m-d\TH:i:s\Z') !== $normalized) {
            return null;
        }

        return $dt->getTimestamp();
    }

    /**
     * Create a Safepay Tracker + Time-Based Token (TBT) and return hosted checkout URL.
     *
     * @return array{trackerToken: string, checkoutUrl: string, environment: string}
     */
    public function createCheckoutSession(array $order, string $redirectUrl, string $cancelUrl): array
    {
        if (!$this->isConfigured()) {
            throw new RuntimeException('GATEWAY_NOT_CONFIGURED:Safepay gateway credentials are not configured on this server.');
        }

        $env = $this->getEnvironment();
        $baseUrl = rtrim((string) ($this->gatewayConfig['base_url'] ?? ($env === 'production'
            ? 'https://api.getsafepay.com'
            : 'https://sandbox.api.getsafepay.com')), '/');
        $defaultCheckout = $env === 'production'
            ? 'https://www.getsafepay.com/components'
            : 'https://sandbox.api.getsafepay.com/components';
        $checkoutBase = rtrim((string) ($this->gatewayConfig['checkout_url'] ?? $defaultCheckout), '/');
        $apiKey = (string) ($this->gatewayConfig['api_key'] ?? '');
        $v1Secret = (string) ($this->gatewayConfig['v1_secret'] ?? '');

        $orderNumber = (string) ($order['orderNumber'] ?? '');
        $orderId = (string) ($order['id'] ?? '');
        $amountPaisas = self::toPaisas((float) ($order['totalAmount'] ?? 0));
        if ($orderNumber === '' || $amountPaisas <= 0) {
            throw new RuntimeException('VALIDATION:Order reference and payable amount must be positive.');
        }

        $trackerPayload = json_encode([
            'merchant_api_key' => $apiKey,
            'intent' => 'CYBERSOURCE',
            'mode' => 'payment',
            'currency' => 'PKR',
            'amount' => $amountPaisas,
            'metadata' => [
                'order_id' => $orderNumber,
                'order_doc_id' => $orderId,
            ],
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '{}';

        $trackerRes = $this->request(
            'POST',
            $baseUrl . '/order/payments/v3/',
            [
                'Content-Type: application/json',
                'Accept: application/json',
                'X-SFPY-MERCHANT-SECRET: ' . $v1Secret,
            ],
            $trackerPayload
        );

        if ($trackerRes['status'] >= 400) {
            $this->logger->error('safepay_tracker_init_failed', [
                'status' => $trackerRes['status'],
                'orderNumber' => $orderNumber,
            ]);
            throw new RuntimeException('GATEWAY_ERROR:Unable to initialize Safepay payment session.');
        }

        $trackerData = is_array($trackerRes['body']['data'] ?? null) ? $trackerRes['body']['data'] : [];
        $trackerToken = self::firstNonEmptyString(
            $trackerData['token'] ?? null,
            $trackerData['tracker']['token'] ?? null,
            $trackerData['tracker'] ?? null
        );

        if ($trackerToken === '') {
            $this->logger->error('safepay_tracker_missing', ['orderNumber' => $orderNumber]);
            throw new RuntimeException('GATEWAY_ERROR:Safepay did not return a valid session tracker.');
        }

        // Request Time-Based Token (TBT) valid for 30 minutes
        $tbtRes = $this->request(
            'POST',
            $baseUrl . '/client/passport/v1/token',
            [
                'Content-Type: application/json',
                'Accept: application/json',
                'X-SFPY-MERCHANT-SECRET: ' . $v1Secret,
            ],
            '{}'
        );

        if ($tbtRes['status'] >= 400) {
            $this->logger->error('safepay_passport_failed', [
                'status' => $tbtRes['status'],
                'orderNumber' => $orderNumber,
            ]);
            throw new RuntimeException('GATEWAY_ERROR:Unable to authenticate hosted checkout token.');
        }

        $tbt = self::extractScalar($tbtRes['body']['data'] ?? null);
        if ($tbt === '') {
            throw new RuntimeException('GATEWAY_ERROR:Safepay did not return a checkout session token.');
        }

        // Documented Safepay Hosted Checkout v3 query parameter: beacon=<trackerToken>
        $query = http_build_query([
            'env' => $env,
            'beacon' => $trackerToken,
            'tbt' => $tbt,
            'source' => 'hosted',
            'order_id' => $orderNumber,
            'redirect_url' => $redirectUrl,
            'cancel_url' => $cancelUrl,
        ], '', '&', PHP_QUERY_RFC3986);

        return [
            'trackerToken' => $trackerToken,
            'checkoutUrl' => $checkoutBase . '?' . $query,
            'environment' => $env,
        ];
    }

    /**
     * Authoritative server-to-server payment inquiry via Safepay Reporter API v1.
     */
    public function fetchTrackerStatus(string $trackerToken): array
    {
        if (!$this->isConfigured()) {
            throw new RuntimeException('GATEWAY_NOT_CONFIGURED:Safepay gateway credentials are not configured.');
        }

        $cleanTracker = trim($trackerToken);
        if ($cleanTracker === '' || preg_match('/^[a-zA-Z0-9_\-]+$/', $cleanTracker) !== 1) {
            throw new RuntimeException('VALIDATION:Invalid payment tracker identifier.');
        }

        $env = $this->getEnvironment();
        $baseUrl = rtrim((string) ($this->gatewayConfig['base_url'] ?? ($env === 'production'
            ? 'https://api.getsafepay.com'
            : 'https://sandbox.api.getsafepay.com')), '/');
        $v1Secret = (string) ($this->gatewayConfig['v1_secret'] ?? '');

        $res = $this->request(
            'GET',
            $baseUrl . '/reporter/api/v1/payments/' . rawurlencode($cleanTracker),
            [
                'Accept: application/json',
                'X-SFPY-MERCHANT-SECRET: ' . $v1Secret,
            ],
            null
        );

        if ($res['status'] >= 400) {
            $this->logger->error('safepay_reporter_failed', [
                'status' => $res['status'],
                'tracker' => $cleanTracker,
            ]);
            throw new RuntimeException('GATEWAY_ERROR:Unable to verify payment status with Safepay.');
        }

        $data = is_array($res['body']['data'] ?? null) ? $res['body']['data'] : $res['body'];
        return is_array($data) ? $data : [];
    }

    /**
     * Strict Safepay Webhooks v2 signature verification:
     *  - Header format: X-SFPY-SIGNATURE: sha256=<64 lowercase hex digest>
     *  - Timestamp format: X-SFPY-TIMESTAMP: UTC RFC 3339 (within +/-300s replay window)
     *  - Secret: Base64-decoded webhook_secret
     *  - Signed message: <X-SFPY-TIMESTAMP>.<exact raw unparsed HTTP body>
     *  - Constant-time comparison via hash_equals()
     *
     * @return array{valid: bool, reason: string}
     */
    public function verifyWebhookSignature(
        string $rawBody,
        string $signatureHeader,
        string $timestampHeader,
        ?int $nowTs = null
    ): array {
        $secret = trim((string) ($this->gatewayConfig['webhook_secret'] ?? ''));
        if ($secret === '') {
            return ['valid' => false, 'reason' => 'Webhook secret not configured.'];
        }

        $sig = trim($signatureHeader);
        $tsRaw = trim($timestampHeader);
        if ($sig === '' || $tsRaw === '') {
            return ['valid' => false, 'reason' => 'Missing Safepay signature or timestamp headers.'];
        }

        // Strict v2 signature format: sha256=<64-char lowercase hex>
        if (preg_match('/^sha256=([a-f0-9]{64})$/', $sig, $sigMatch) !== 1) {
            return ['valid' => false, 'reason' => 'Malformed Safepay v2 signature format; expected sha256=<64-hex>.'];
        }
        $receivedHex = $sigMatch[1];

        // Strict v2 timestamp format: UTC RFC 3339
        $parsedTs = self::parseRfc3339UtcTimestamp($tsRaw);
        if ($parsedTs === null || $parsedTs <= 0) {
            return ['valid' => false, 'reason' => 'Malformed webhook timestamp header; expected UTC RFC 3339.'];
        }

        $current = $nowTs ?? time();
        if (abs($current - $parsedTs) > self::MAX_WEBHOOK_AGE_SECONDS) {
            return ['valid' => false, 'reason' => 'Webhook timestamp outside allowed tolerance window.'];
        }

        $decodedSecret = base64_decode($secret, true);
        if (!is_string($decodedSecret) || $decodedSecret === '') {
            return ['valid' => false, 'reason' => 'Invalid configured base64 webhook secret.'];
        }

        $signedPayload = $tsRaw . '.' . $rawBody;
        $computedHex = hash_hmac('sha256', $signedPayload, $decodedSecret);

        if (!hash_equals($computedHex, $receivedHex)) {
            return ['valid' => false, 'reason' => 'Webhook HMAC signature mismatch.'];
        }

        return ['valid' => true, 'reason' => 'ok'];
    }

    /**
     * Maps authoritative Safepay Reporter v1 payload (plus optional verified Webhooks v2 event type)
     * onto Eirvan PaymentStatus and validates tracker, amount, currency, and order metadata.
     *
     * @return array{
     *   status: 'Paid'|'Failed'|'Cancelled'|'Expired'|'Refunded'|'Disputed'|'Pending',
     *   gatewayRef: string,
     *   mismatchReason: ?string,
     *   rawState: string
     * }
     */
    public function evaluateGatewayTrackerPayload(array $trackerData, array $order, string $webhookEventType = ''): array
    {
        $expectedTracker = trim((string) ($order['gatewayTrackerToken'] ?? ''));
        $reportedTracker = self::firstNonEmptyString(
            $trackerData['tracker']['token'] ?? null,
            $trackerData['tracker'] ?? null,
            $trackerData['token'] ?? null
        );

        if ($expectedTracker !== '' && $reportedTracker !== '' && !hash_equals($expectedTracker, $reportedTracker)) {
            return [
                'status' => 'Failed',
                'gatewayRef' => '',
                'mismatchReason' => 'Gateway tracker mismatch during verification.',
                'rawState' => 'TRACKER_MISMATCH',
            ];
        }

        $state = strtoupper(self::firstNonEmptyString(
            $trackerData['state'] ?? null,
            $trackerData['status'] ?? null,
            $trackerData['tracker']['state'] ?? null,
            $trackerData['charge']['state'] ?? null
        ));

        $gatewayRef = self::firstNonEmptyString(
            $trackerData['reference'] ?? null,
            $trackerData['charge']['token'] ?? null,
            $trackerData['charge']['id'] ?? null,
            $trackerData['payment_method']['reference'] ?? null,
            $reportedTracker
        );

        $eventType = strtolower(trim($webhookEventType));

        // Informational / non-terminal Webhooks v2 events must never trigger settlement or failure transitions
        $informationalEvents = [
            'payment.created',
            'payment.pending_authorization',
            'payment.authorized',
            'refund.created',
            'refund.failed',
            'refund.canceled',
            'refund.cancelled',
        ];
        if ($eventType !== '' && in_array($eventType, $informationalEvents, true)) {
            return [
                'status' => 'Pending',
                'gatewayRef' => $gatewayRef,
                'mismatchReason' => null,
                'rawState' => $state !== '' ? $state : strtoupper($eventType),
            ];
        }

        $mappedStatus = match ($state) {
            'TRACKER_ENDED', 'PAID', 'COMPLETED', 'SETTLED' => 'Paid',
            'TRACKER_CANCELLED', 'CANCELLED', 'CANCELED' => 'Cancelled',
            'TRACKER_EXPIRED', 'EXPIRED' => 'Expired',
            'TRACKER_FAILED', 'FAILED', 'DECLINED' => 'Failed',
            'REFUNDED', 'PARTIALLY_REFUNDED', 'TRACKER_REFUNDED' => 'Refunded',
            'DISPUTED', 'CHARGEBACK' => 'Disputed',
            default => 'Pending',
        };

        // Post-settlement Webhooks v2 events override immutable TRACKER_ENDED so refunds/disputes are never misclassified as Paid
        if (in_array($eventType, ['refund.completed', 'refund.succeeded', 'refund.settled', 'payment.refunded', 'payment.refund_partial'], true)) {
            $mappedStatus = 'Refunded';
        } elseif (in_array($eventType, ['dispute.created', 'charge.disputed', 'payment.disputed'], true)) {
            $mappedStatus = 'Disputed';
        } elseif ($mappedStatus === 'Pending') {
            if (in_array($eventType, ['payment.failed', 'payment.rejected'], true)) {
                $mappedStatus = 'Failed';
            } elseif (in_array($eventType, ['payment.cancelled', 'payment.canceled'], true)) {
                $mappedStatus = 'Cancelled';
            } elseif ($eventType === 'payment.expired') {
                $mappedStatus = 'Expired';
            }
        }

        // Strict currency validation across Reporter v1 fields
        $reportedCurrency = strtoupper(self::firstNonEmptyString(
            $trackerData['currency'] ?? null,
            $trackerData['purchase_totals']['quote_amount']['currency'] ?? null,
            $trackerData['purchase_totals']['base_amount']['currency'] ?? null,
            $trackerData['tracker']['currency'] ?? null,
            $trackerData['charge']['currency'] ?? null
        ));

        if ($reportedCurrency !== '' && $reportedCurrency !== 'PKR') {
            return [
                'status' => 'Failed',
                'gatewayRef' => $gatewayRef,
                'mismatchReason' => "Currency mismatch: expected PKR, received {$reportedCurrency}.",
                'rawState' => $state,
            ];
        }

        // Strict paisas amount validation against authoritative server-computed order total
        $expectedPaisas = self::toPaisas((float) ($order['totalAmount'] ?? 0));
        $rawReportedAmount = $trackerData['purchase_totals']['quote_amount']['amount']
            ?? $trackerData['purchase_totals']['base_amount']['amount']
            ?? $trackerData['tracker']['amount']
            ?? $trackerData['charge']['amount']
            ?? $trackerData['amount']
            ?? null;

        if ($rawReportedAmount !== null && $rawReportedAmount !== '' && is_numeric($rawReportedAmount)) {
            $reportedPaisas = (int) round((float) $rawReportedAmount);
            if ($reportedPaisas !== $expectedPaisas) {
                return [
                    'status' => 'Failed',
                    'gatewayRef' => $gatewayRef,
                    'mismatchReason' => "Amount mismatch: expected {$expectedPaisas} paisas, received {$reportedPaisas} paisas.",
                    'rawState' => $state,
                ];
            }
        } elseif ($mappedStatus === 'Paid') {
            return [
                'status' => 'Failed',
                'gatewayRef' => $gatewayRef,
                'mismatchReason' => 'Missing verified gateway amount during Paid check.',
                'rawState' => $state,
            ];
        }

        // Handle both plain string metadata.order_id and Reporter v1 object {"key":"order_id","value":"ZDS-..."}
        $metaOrderId = self::firstNonEmptyString(
            $trackerData['metadata']['order_id'] ?? null,
            $trackerData['charge']['metadata']['order_id'] ?? null,
            $trackerData['order_id'] ?? null
        );
        $expectedOrderNumber = trim((string) ($order['orderNumber'] ?? ''));
        if ($metaOrderId !== '' && $expectedOrderNumber !== '' && !hash_equals($expectedOrderNumber, $metaOrderId)) {
            return [
                'status' => 'Failed',
                'gatewayRef' => $gatewayRef,
                'mismatchReason' => "Order reference mismatch: expected {$expectedOrderNumber}, got {$metaOrderId}.",
                'rawState' => $state,
            ];
        }

        return [
            'status' => $mappedStatus,
            'gatewayRef' => $gatewayRef,
            'mismatchReason' => null,
            'rawState' => $state,
        ];
    }

    /**
     * @return array{status: int, body: array}
     */
    private function request(string $method, string $url, array $headers, ?string $rawBody): array
    {
        if ($this->httpTransport !== null) {
            return ($this->httpTransport)($method, $url, $headers, $rawBody);
        }

        if (!extension_loaded('curl')) {
            throw new RuntimeException('Server cURL extension is unavailable.');
        }

        $ch = curl_init($url);
        $opts = [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HTTPHEADER => $headers,
        ];
        if ($rawBody !== null) {
            $opts[CURLOPT_POSTFIELDS] = $rawBody;
        }
        curl_setopt_array($ch, $opts);

        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        unset($ch);

        if ($raw === false) {
            $this->logger->error('safepay_curl_failure', ['method' => $method, 'error' => $err]);
            throw new RuntimeException('GATEWAY_ERROR:Network error communicating with Safepay.');
        }

        $decoded = json_decode((string) $raw, true);
        return [
            'status' => $status,
            'body' => is_array($decoded) ? $decoded : [],
        ];
    }
}
