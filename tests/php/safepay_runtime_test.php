<?php
declare(strict_types=1);

/**
 * Isolated PHP 8.5 Runtime Test Suite for SafepayService, PaymentController, and OrderController.
 *
 * Uses REAL final classes (FirestoreService, GoogleJwtService, FirebaseAuthVerifier, AuthMiddleware,
 * RateLimitMiddleware, OrderController, PaymentController, SafepayService) backed by mocked curl_*
 * functions in namespace Eirvan\Services and ephemeral RSA keys in sys_get_temp_dir().
 * Never connects to production Firestore, live IONOS, or live Safepay endpoints.
 */

namespace Eirvan\Services {
    final class SpMockCurlHandle
    {
        public string $url = '';
        public string $method = 'GET';
        public array $headers = [];
        public ?string $body = null;
        /** @var callable|null */
        public $headerFn = null;
        public int $lastStatus = 0;
        public string $lastError = '';
    }

    final class SpMockTransport
    {
        /** @var callable|null */
        public static $handler = null;
        /** @var list<array{method: string, url: string, body: ?string}> */
        public static array $requests = [];

        public static function reset(callable $handler): void
        {
            self::$handler = $handler;
            self::$requests = [];
        }
    }

    function curl_init(?string $url = null): SpMockCurlHandle
    {
        $h = new SpMockCurlHandle();
        if ($url !== null) {
            $h->url = $url;
        }
        return $h;
    }

    function curl_setopt_array(SpMockCurlHandle $handle, array $options): bool
    {
        if (isset($options[CURLOPT_URL])) {
            $handle->url = (string) $options[CURLOPT_URL];
        }
        if (isset($options[CURLOPT_CUSTOMREQUEST])) {
            $handle->method = strtoupper((string) $options[CURLOPT_CUSTOMREQUEST]);
        } elseif (!empty($options[CURLOPT_POST])) {
            $handle->method = 'POST';
        }
        if (isset($options[CURLOPT_HTTPHEADER]) && is_array($options[CURLOPT_HTTPHEADER])) {
            $handle->headers = $options[CURLOPT_HTTPHEADER];
        }
        if (isset($options[CURLOPT_POSTFIELDS])) {
            $handle->body = (string) $options[CURLOPT_POSTFIELDS];
        }
        if (isset($options[CURLOPT_HEADERFUNCTION]) && is_callable($options[CURLOPT_HEADERFUNCTION])) {
            $handle->headerFn = $options[CURLOPT_HEADERFUNCTION];
        }
        return true;
    }

    function curl_exec(SpMockCurlHandle $handle): string|false
    {
        SpMockTransport::$requests[] = [
            'method' => $handle->method,
            'url' => $handle->url,
            'body' => $handle->body,
        ];

        $handler = SpMockTransport::$handler;
        if (!is_callable($handler)) {
            $handle->lastStatus = 0;
            $handle->lastError = 'No mock HTTP handler registered.';
            return false;
        }

        $resp = $handler($handle->method, $handle->url, $handle->body, $handle->headers);
        $handle->lastStatus = (int) ($resp['status'] ?? 0);
        $handle->lastError = (string) ($resp['error'] ?? '');

        if (is_callable($handle->headerFn) && !empty($resp['headers']) && is_array($resp['headers'])) {
            foreach ($resp['headers'] as $headerLine) {
                ($handle->headerFn)($handle, $headerLine . "\r\n");
            }
        }

        if (($resp['false'] ?? false) === true) {
            return false;
        }

        return (string) ($resp['body'] ?? '');
    }

    function curl_getinfo(SpMockCurlHandle $handle, int $option = 0): mixed
    {
        if ($option === CURLINFO_HTTP_CODE) {
            return $handle->lastStatus;
        }
        return ['http_code' => $handle->lastStatus];
    }

    function curl_error(SpMockCurlHandle $handle): string
    {
        return $handle->lastError;
    }

    function usleep(int $microseconds): void
    {
        // Instant no-op in mocked runtime tests
    }
}

namespace {
    use Eirvan\Controllers\OrderController;
    use Eirvan\Controllers\PaymentController;
    use Eirvan\Middleware\AuthMiddleware;
    use Eirvan\Middleware\RateLimitMiddleware;
    use Eirvan\Services\FirebaseAuthVerifier;
    use Eirvan\Services\FirestoreService;
    use Eirvan\Services\GoogleJwtService;
    use Eirvan\Services\LoggerService;
    use Eirvan\Services\SafepayService;
    use Eirvan\Services\SpMockTransport;

    require_once __DIR__ . '/../../backend/services/LoggerService.php';
    require_once __DIR__ . '/../../backend/services/GoogleJwtService.php';
    require_once __DIR__ . '/../../backend/services/FirebaseAuthVerifier.php';
    require_once __DIR__ . '/../../backend/services/FirestoreService.php';
    require_once __DIR__ . '/../../backend/middleware/AuthMiddleware.php';
    require_once __DIR__ . '/../../backend/middleware/RateLimitMiddleware.php';
    require_once __DIR__ . '/../../backend/validators/RequestValidator.php';
    require_once __DIR__ . '/../../backend/services/SafepayService.php';
    require_once __DIR__ . '/../../backend/controllers/OrderController.php';
    require_once __DIR__ . '/../../backend/controllers/PaymentController.php';

    final class SpTestFailure extends RuntimeException {}

    function spAssertTrue(bool $cond, string $msg): void
    {
        if (!$cond) {
            throw new SpTestFailure($msg);
        }
    }

    function spAssertSame(mixed $expected, mixed $actual, string $msg): void
    {
        if ($expected !== $actual) {
            throw new SpTestFailure(sprintf(
                "%s\nExpected: %s\nActual:   %s",
                $msg,
                var_export($expected, true),
                var_export($actual, true)
            ));
        }
    }

    function spBase64Url(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    function spEncodeVal(mixed $val): array
    {
        if ($val === null) {
            return ['nullValue' => null];
        }
        if (is_bool($val)) {
            return ['booleanValue' => $val];
        }
        if (is_int($val)) {
            return ['integerValue' => (string) $val];
        }
        if (is_float($val)) {
            return ['doubleValue' => $val];
        }
        if (is_string($val)) {
            return ['stringValue' => $val];
        }
        if ($val instanceof stdClass) {
            return ['mapValue' => ['fields' => new stdClass()]];
        }
        if (is_array($val)) {
            if (array_is_list($val)) {
                return ['arrayValue' => ['values' => array_map('spEncodeVal', $val)]];
            }
            $fields = [];
            foreach ($val as $k => $v) {
                $fields[(string) $k] = spEncodeVal($v);
            }
            return ['mapValue' => ['fields' => empty($fields) ? new stdClass() : $fields]];
        }
        return ['stringValue' => (string) $val];
    }

    function spDecodeVal(array $typed): mixed
    {
        if (array_key_exists('nullValue', $typed)) return null;
        if (array_key_exists('booleanValue', $typed)) return (bool) $typed['booleanValue'];
        if (array_key_exists('integerValue', $typed)) return (int) $typed['integerValue'];
        if (array_key_exists('doubleValue', $typed)) return (float) $typed['doubleValue'];
        if (array_key_exists('stringValue', $typed)) return (string) $typed['stringValue'];
        if (array_key_exists('timestampValue', $typed)) return (string) $typed['timestampValue'];
        if (array_key_exists('arrayValue', $typed)) {
            return array_map('spDecodeVal', (array) ($typed['arrayValue']['values'] ?? []));
        }
        if (array_key_exists('mapValue', $typed)) {
            $out = [];
            foreach ((array) ($typed['mapValue']['fields'] ?? []) as $k => $v) {
                $out[(string) $k] = spDecodeVal($v);
            }
            return $out;
        }
        return null;
    }

    function spDecodeFields(array $fields): array
    {
        $out = [];
        foreach ($fields as $k => $v) {
            if (is_array($v)) {
                $out[(string) $k] = spDecodeVal($v);
            }
        }
        return $out;
    }

    function spFormatDoc(string $docPrefixName, string $col, string $docId, array $data, string $updateTime): array
    {
        $fields = [];
        foreach ($data as $k => $v) {
            if (is_string($k) && str_starts_with($k, '_')) {
                continue;
            }
            $fields[(string) $k] = spEncodeVal($v);
        }
        return [
            'name' => "{$docPrefixName}/{$col}/{$docId}",
            'fields' => empty($fields) ? new stdClass() : $fields,
            'updateTime' => $updateTime,
        ];
    }

    function spUtcRfc3339(int $offsetSec = 0, bool $fractional = true): string
    {
        $ts = time() + $offsetSec;
        return gmdate('Y-m-d\TH:i:s', $ts) . ($fractional ? '.123456Z' : 'Z');
    }

    function spSignV2(string $rawBody, string $tsHeader, string $secretRaw): string
    {
        return 'sha256=' . hash_hmac('sha256', "{$tsHeader}.{$rawBody}", $secretRaw);
    }

    function spCreateFixtures(): array
    {
        $tmpDir = sys_get_temp_dir() . '/eirvan_sp_real_' . bin2hex(random_bytes(6));
        mkdir($tmpDir . '/logs', 0750, true);
        mkdir($tmpDir . '/cache', 0750, true);

        $pkey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        if ($pkey === false) {
            throw new RuntimeException('Failed to generate ephemeral RSA key.');
        }
        $privPem = '';
        openssl_pkey_export($pkey, $privPem);

        $csr = openssl_csr_new(['commonName' => 'eirvan-sp-test.local'], $pkey);
        $cert = openssl_csr_sign($csr, null, $pkey, 7);
        $certPem = '';
        openssl_x509_export($cert, $certPem);

        $saPath = $tmpDir . '/mock-sa.json';
        file_put_contents($saPath, json_encode([
            'client_email' => 'mock-sp-runner@test-project.iam.gserviceaccount.com',
            'private_key' => $privPem,
        ]));

        return [
            'tmpDir' => $tmpDir,
            'saPath' => $saPath,
            'privateKeyPem' => $privPem,
            'certPem' => $certPem,
            'kid' => 'sp-mock-kid-1',
            'projectId' => 'gen-lang-client-sp-test',
            'databaseId' => 'mock-sp-db',
        ];
    }

    function spSignAdminJwt(array $fixtures): string
    {
        $now = time();
        $header = spBase64Url(json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => $fixtures['kid']]));
        $claims = [
            'iss' => 'https://securetoken.google.com/' . $fixtures['projectId'],
            'aud' => $fixtures['projectId'],
            'sub' => 'admin-uid-sp-1',
            'email' => 'admin@eirvan-test.local',
            'email_verified' => true,
            'iat' => $now - 30,
            'auth_time' => $now - 30,
            'exp' => $now + 3600,
        ];
        $payload = spBase64Url(json_encode($claims));
        $sig = '';
        openssl_sign($header . '.' . $payload, $sig, $fixtures['privateKeyPem'], OPENSSL_ALGO_SHA256);
        return $header . '.' . $payload . '.' . spBase64Url($sig);
    }

    $fixtures = spCreateFixtures();
    $adminToken = spSignAdminJwt($fixtures);
    $_SERVER['REMOTE_ADDR'] = '127.0.0.1';
    $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

    $webhookSecretRaw = random_bytes(32);
    $webhookSecretB64 = base64_encode($webhookSecretRaw);
    $gwConfig = [
        'provider' => 'safepay',
        'environment' => 'sandbox',
        'api_key' => 'sec_sandbox_test_key',
        'v1_secret' => 'v1_sandbox_test_secret',
        'webhook_secret' => $webhookSecretB64,
        'base_url' => 'https://sandbox.api.getsafepay.com',
        'checkout_url' => 'https://sandbox.api.getsafepay.com/components',
        'redirect_base_url' => 'https://www.eirvanfoods.com',
    ];

    /**
     * Builds the real controller stack over an isolated in-memory Firestore REST emulator.
     */
    $buildHarness = static function (callable $safepayHttpHandler, ?array $gwOverride = null) use ($fixtures, $gwConfig): array {
        $runDir = $fixtures['tmpDir'] . '/run_' . bin2hex(random_bytes(4));
        mkdir($runDir . '/cache', 0750, true);
        mkdir($runDir . '/logs', 0750, true);

        $store = [
            'admins' => [
                'admin-uid-sp-1' => ['uid' => 'admin-uid-sp-1', 'active' => true, 'role' => 'super_admin'],
            ],
            'products' => [
                'prod-1' => [
                    'id' => 'prod-1',
                    'name' => 'Kashmiri Mamra Almonds',
                    'imageUrl' => '/assets/images/kashmiri_mamra_almonds.jpg',
                    'inStock' => true,
                    'variants' => [
                        ['id' => 'var-1-250', 'weight' => '250g', 'sku' => 'MAM-250', 'price' => 2200, 'salePrice' => 1950, 'stock' => 10],
                    ],
                ],
            ],
            'coupons' => [
                'SHAHI10' => [
                    'code' => 'SHAHI10',
                    'discountType' => 'percentage',
                    'discountValue' => 10,
                    'minOrderAmount' => 1000,
                    'isActive' => true,
                    'expiryDate' => '2029-12-31',
                    'usageCount' => 0,
                ],
            ],
            'public_settings' => [
                'main' => [
                    'freeShippingThreshold' => 3500,
                    'standardShippingRate' => 250,
                    'codEnabled' => true,
                    'onlinePaymentEnabled' => true,
                ],
            ],
        ];
        $updateTimes = [];
        $txSeq = 0;
        $verSeq = 1;
        $touchTime = static function () use (&$verSeq): string {
            return gmdate('Y-m-d\TH:i:s', 1765000000 + ($verSeq++)) . '.000000Z';
        };
        foreach ($store as $col => $docs) {
            foreach ($docs as $id => $_doc) {
                $updateTimes["{$col}/{$id}"] = $touchTime();
            }
        }

        $docPrefixName = sprintf('projects/%s/databases/%s/documents', $fixtures['projectId'], $fixtures['databaseId']);
        $urlPrefix = "https://firestore.googleapis.com/v1/{$docPrefixName}";

        SpMockTransport::reset(static function (string $method, string $url, ?string $rawBody) use (
            $fixtures,
            $docPrefixName,
            $urlPrefix,
            &$store,
            &$updateTimes,
            &$txSeq,
            $touchTime
        ): array {
            if ($url === 'https://oauth2.googleapis.com/token') {
                return [
                    'status' => 200,
                    'body' => json_encode(['access_token' => 'mock-sp-oauth-token', 'expires_in' => 3600]),
                ];
            }
            if ($url === 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com') {
                return [
                    'status' => 200,
                    'headers' => ['Cache-Control: public, max-age=3600'],
                    'body' => json_encode([$fixtures['kid'] => $fixtures['certPem']]),
                ];
            }

            if (!str_starts_with($url, $urlPrefix)) {
                throw new RuntimeException('Unexpected outbound HTTP call in Safepay test: ' . $method . ' ' . $url);
            }

            $rel = substr($url, strlen($urlPrefix));
            $parsed = parse_url('https://mock.local/' . ltrim($rel, '/'));
            $path = ltrim((string) ($parsed['path'] ?? ''), '/');
            $body = is_string($rawBody) && $rawBody !== '' ? (json_decode($rawBody, true) ?: []) : [];

            if ($method === 'POST' && $path === ':beginTransaction') {
                $txSeq++;
                return ['status' => 200, 'body' => json_encode(['transaction' => 'tx-' . $txSeq])];
            }
            if ($method === 'POST' && $path === ':rollback') {
                return ['status' => 200, 'body' => '{}'];
            }
            if ($method === 'POST' && $path === ':commit') {
                $writes = (array) ($body['writes'] ?? []);
                // First validate preconditions atomically
                foreach ($writes as $w) {
                    $targetName = (string) ($w['update']['name'] ?? ($w['transform']['document'] ?? ''));
                    $short = str_starts_with($targetName, $docPrefixName . '/')
                        ? substr($targetName, strlen($docPrefixName) + 1)
                        : '';
                    [$col, $id] = explode('/', $short, 2);
                    $exists = isset($store[$col][$id]);
                    $pre = $w['currentDocument'] ?? [];
                    if (isset($pre['exists']) && (bool) $pre['exists'] === false && $exists) {
                        return ['status' => 409, 'body' => json_encode(['error' => ['status' => 'ALREADY_EXISTS']])];
                    }
                    if (isset($pre['exists']) && (bool) $pre['exists'] === true && !$exists) {
                        return ['status' => 400, 'body' => json_encode(['error' => ['status' => 'FAILED_PRECONDITION']])];
                    }
                    if (isset($pre['updateTime']) && (!$exists || ($updateTimes["{$col}/{$id}"] ?? '') !== $pre['updateTime'])) {
                        return ['status' => 409, 'body' => json_encode(['error' => ['status' => 'ABORTED']])];
                    }
                }
                // Apply writes
                foreach ($writes as $w) {
                    if (isset($w['update'])) {
                        $targetName = (string) $w['update']['name'];
                        $short = substr($targetName, strlen($docPrefixName) + 1);
                        [$col, $id] = explode('/', $short, 2);
                        $decoded = spDecodeFields((array) ($w['update']['fields'] ?? []));
                        $mask = (array) ($w['updateMask']['fieldPaths'] ?? []);
                        if (!empty($mask) && isset($store[$col][$id])) {
                            $merged = $store[$col][$id];
                            foreach ($mask as $field) {
                                if (array_key_exists($field, $decoded)) {
                                    $merged[$field] = $decoded[$field];
                                }
                            }
                            $store[$col][$id] = $merged;
                        } else {
                            $store[$col][$id] = $decoded;
                        }
                        $updateTimes["{$col}/{$id}"] = $touchTime();
                    } elseif (isset($w['transform'])) {
                        $targetName = (string) $w['transform']['document'];
                        $short = substr($targetName, strlen($docPrefixName) + 1);
                        [$col, $id] = explode('/', $short, 2);
                        foreach ((array) ($w['transform']['fieldTransforms'] ?? []) as $ft) {
                            $fp = (string) ($ft['fieldPath'] ?? '');
                            $inc = (int) ($ft['increment']['integerValue'] ?? 0);
                            $store[$col][$id][$fp] = (int) ($store[$col][$id][$fp] ?? 0) + $inc;
                        }
                        $updateTimes["{$col}/{$id}"] = $touchTime();
                    }
                }
                return ['status' => 200, 'body' => json_encode(['commitTime' => $touchTime()])];
            }
            if ($method === 'POST' && $path === ':runQuery') {
                $sq = (array) ($body['structuredQuery'] ?? []);
                $col = (string) ($sq['from'][0]['collectionId'] ?? '');
                $limit = (int) ($sq['limit'] ?? 50);
                $filters = [];
                if (isset($sq['where']['fieldFilter'])) {
                    $filters = [$sq['where']['fieldFilter']];
                } elseif (isset($sq['where']['compositeFilter']['filters'])) {
                    $filters = (array) $sq['where']['compositeFilter']['filters'];
                }
                $rows = [];
                foreach ($store[$col] ?? [] as $id => $doc) {
                    $ok = true;
                    foreach ($filters as $f) {
                        $fp = (string) ($f['field']['fieldPath'] ?? '');
                        $expectedVal = spDecodeVal((array) ($f['value'] ?? []));
                        if (($doc[$fp] ?? null) !== $expectedVal) {
                            $ok = false;
                            break;
                        }
                    }
                    if ($ok) {
                        $rows[] = ['document' => spFormatDoc($docPrefixName, $col, (string) $id, $doc, $updateTimes["{$col}/{$id}"] ?? $touchTime())];
                    }
                }
                return ['status' => 200, 'body' => json_encode(array_slice($rows, 0, $limit))];
            }

            $parts = explode('/', ltrim($path, '/'));
            $col = rawurldecode($parts[0] ?? '');
            $docId = isset($parts[1]) ? rawurldecode($parts[1]) : null;
            if ($method === 'GET' && $docId !== null) {
                if (!isset($store[$col][$docId])) {
                    return ['status' => 404, 'body' => json_encode(['error' => ['status' => 'NOT_FOUND']])];
                }
                return ['status' => 200, 'body' => json_encode(spFormatDoc($docPrefixName, $col, $docId, $store[$col][$docId], $updateTimes["{$col}/{$docId}"] ?? $touchTime()))];
            }
            if ($method === 'PATCH' && $docId !== null) {
                $decoded = spDecodeFields((array) ($body['fields'] ?? []));
                parse_str((string) ($parsed['query'] ?? ''), $q);
                $existing = $store[$col][$docId] ?? [];
                $merged = array_merge($existing, $decoded);
                $store[$col][$docId] = $merged;
                $updateTimes["{$col}/{$docId}"] = $touchTime();
                return ['status' => 200, 'body' => json_encode(spFormatDoc($docPrefixName, $col, $docId, $merged, $updateTimes["{$col}/{$docId}"]))];
            }

            throw new RuntimeException("Unhandled Firestore mock route: {$method} {$url}");
        });

        $logger = new LoggerService($runDir . '/logs');
        $jwt = new GoogleJwtService($fixtures['saPath'], $runDir . '/cache', $logger);
        $firestore = new FirestoreService($fixtures['projectId'], $fixtures['databaseId'], $jwt, $logger);
        $verifier = new FirebaseAuthVerifier($fixtures['projectId'], $runDir . '/cache', $logger);
        $auth = new AuthMiddleware($verifier, $firestore, $logger);
        $rl = new RateLimitMiddleware($runDir . '/cache', $logger, []);
        $safepay = new SafepayService($gwOverride ?? $gwConfig, $logger, $safepayHttpHandler);
        $orderCtrl = new OrderController($firestore, $auth, $rl, $logger);
        $payCtrl = new PaymentController($firestore, $orderCtrl, $safepay, $rl, $logger);

        return ['store' => &$store, 'safepay' => $safepay, 'orders' => $orderCtrl, 'payments' => $payCtrl, 'firestore' => $firestore];
    };

    $baseOrderPayload = [
        'idempotencyKey' => 'idem-sp-001',
        'customerName' => 'Tariq Mahmood',
        'customerPhone' => '03176369458',
        'city' => 'Lahore',
        'province' => 'Punjab',
        'address' => 'Street 3 Sahowari, Mughalpura, Lahore',
        'couponCode' => 'SHAHI10',
        'items' => [['productId' => 'prod-1', 'variantId' => 'var-1-250', 'quantity' => 2]],
    ];
    // 2 * 1950 = 3900 subtotal, shipping = 0 (>=3500), 10% SHAHI10 = 390 -> totalAmount = 3510 PKR = 351000 paisas

    $tests = [];

    $tests['1. Session init stores Pending order (stockDeducted=false) with beacon= URL param and production www.getsafepay.com host'] = static function () use ($buildHarness, $baseOrderPayload, $gwConfig): void {
        $prodCfg = array_merge($gwConfig, ['environment' => 'production']);
        unset($prodCfg['base_url'], $prodCfg['checkout_url']);
        $h = $buildHarness(static function (string $m, string $url): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_abc_1']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_xyz_1']];
            return ['status' => 404, 'body' => []];
        }, $prodCfg);

        $res = $h['payments']->initiate($baseOrderPayload);
        spAssertSame(201, $res['status'], 'Expected HTTP 201');
        spAssertSame('Pending', $res['body']['order']['paymentStatus'], 'Must start Pending');
        spAssertSame(false, $res['body']['order']['stockDeducted'], 'stockDeducted must start false');
        spAssertSame(3510, $res['body']['order']['totalAmount'], 'Expected server-computed total');
        spAssertTrue(str_starts_with($res['body']['checkoutUrl'], 'https://www.getsafepay.com/components?'), 'Prod checkout host mismatch');
        spAssertTrue(str_contains($res['body']['checkoutUrl'], 'beacon=track_abc_1'), 'Expected documented beacon= param');
        spAssertTrue(!str_contains($res['body']['checkoutUrl'], 'tracker='), 'Must not emit undocumented tracker= param');
        spAssertSame(10, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Stock must NOT be deducted before Paid');
        spAssertSame(0, $h['store']['coupons']['SHAHI10']['usageCount'], 'Coupon must NOT increment before Paid');
    };

    $tests['2. Webhooks v2 payment.completed with object metadata.order_id and charge.token settles Paid & deducts stock once'] = static function () use ($buildHarness, $baseOrderPayload, $webhookSecretRaw): void {
        $storeRef = null;
        $h = $buildHarness(static function (string $m, string $url) use (&$storeRef): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_paid_1']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_paid_1']];
            $ord = array_values($storeRef['orders'] ?? [])[0] ?? [];
            return ['status' => 200, 'body' => ['data' => [
                'tracker' => 'track_paid_1',
                'state' => 'TRACKER_ENDED',
                'charge' => ['token' => 'ch_v2_9988', 'currency' => 'PKR', 'amount' => 351000],
                'purchase_totals' => ['quote_amount' => ['amount' => 351000, 'currency' => 'PKR']],
                'metadata' => ['order_id' => ['key' => 'order_id', 'value' => $ord['orderNumber'] ?? '']],
            ]]];
        });
        $storeRef = &$h['store'];

        $init = $h['payments']->initiate($baseOrderPayload);
        $raw = json_encode([
            'identifier' => 'evt_v2_paid_1',
            'webhook_event_type' => 'payment.completed',
            'subject' => [
                'payment' => [
                    'tracker' => 'track_paid_1',
                    'metadata' => ['order_id' => ['key' => 'order_id', 'value' => $init['body']['order']['orderNumber']]],
                ],
            ],
        ]);
        $ts = spUtcRfc3339(0, true);
        $sig = spSignV2($raw, $ts, $webhookSecretRaw);
        $wh = $h['payments']->handleWebhook($raw, [
            'x-sfpy-signature' => $sig,
            'x-sfpy-timestamp' => $ts,
            'x-sfpy-event-id' => 'evt_v2_paid_1',
            'x-sfpy-event-type' => 'payment.completed',
        ]);

        spAssertSame(200, $wh['status'], 'Expected HTTP 200');
        spAssertSame('Paid', $wh['body']['paymentStatus'], 'Expected Paid');
        spAssertSame('Confirmed', $wh['body']['orderStatus'], 'Expected Confirmed');
        spAssertSame(8, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Expected stock deducted 10 -> 8');
        spAssertSame(1, $h['store']['coupons']['SHAHI10']['usageCount'], 'Expected coupon incremented 0 -> 1');
        $savedOrd = array_values($h['store']['orders'])[0];
        spAssertSame('ch_v2_9988', $savedOrd['gatewayTransactionRef'], 'Expected charge.token fallback');
        spAssertSame(true, $savedOrd['stockDeducted'], 'Expected stockDeducted=true');
        spAssertSame('payment.completed', $h['store']['payment_events']['evt_v2_paid_1']['eventType'], 'Expected stored eventType');
    };

    $tests['3. Duplicate Paid webhook replay is idempotent and does not double-deduct stock'] = static function () use ($buildHarness, $baseOrderPayload, $webhookSecretRaw): void {
        $storeRef = null;
        $h = $buildHarness(static function (string $m, string $url) use (&$storeRef): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_rep_1']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_rep_1']];
            $ord = array_values($storeRef['orders'] ?? [])[0] ?? [];
            return ['status' => 200, 'body' => ['data' => [
                'tracker' => 'track_rep_1',
                'state' => 'TRACKER_ENDED',
                'reference' => 'CHRG-REP',
                'purchase_totals' => ['quote_amount' => ['amount' => 351000, 'currency' => 'PKR']],
                'metadata' => ['order_id' => $ord['orderNumber'] ?? ''],
            ]]];
        });
        $storeRef = &$h['store'];

        $init = $h['payments']->initiate($baseOrderPayload);
        $raw = json_encode(['data' => ['tracker' => 'track_rep_1', 'metadata' => ['order_id' => $init['body']['order']['orderNumber']]]]);
        $ts = spUtcRfc3339();
        $sig = spSignV2($raw, $ts, $webhookSecretRaw);
        $headers = ['x-sfpy-signature' => $sig, 'x-sfpy-timestamp' => $ts, 'x-sfpy-event-id' => 'evt_dup', 'x-sfpy-event-type' => 'payment.completed'];
        $h['payments']->handleWebhook($raw, $headers);
        $wh2 = $h['payments']->handleWebhook($raw, $headers);

        spAssertSame(true, $wh2['body']['idempotentReplay'] ?? false, 'Expected idempotentReplay=true');
        spAssertSame(8, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Stock must stay 8');
        spAssertSame(1, $h['store']['coupons']['SHAHI10']['usageCount'], 'Coupon must stay 1');
    };

    $tests['4. Invalid signature and bare-hex (missing sha256= prefix) return 401'] = static function () use ($buildHarness, $webhookSecretRaw): void {
        $h = $buildHarness(static fn (): array => ['status' => 200, 'body' => []]);
        $ts = spUtcRfc3339();
        $wh1 = $h['payments']->handleWebhook('{}', ['x-sfpy-signature' => 'invalidhex', 'x-sfpy-timestamp' => $ts]);
        spAssertSame(401, $wh1['status'], 'Invalid signature must return 401');

        $bareHex = hash_hmac('sha256', "{$ts}.{}", $webhookSecretRaw);
        $wh2 = $h['payments']->handleWebhook('{}', ['x-sfpy-signature' => $bareHex, 'x-sfpy-timestamp' => $ts]);
        spAssertSame(401, $wh2['status'], 'Bare hex without sha256= prefix must return 401');
    };

    $tests['5. Stale RFC 3339 timestamp and raw Unix epoch timestamp return 401'] = static function () use ($buildHarness, $webhookSecretRaw): void {
        $h = $buildHarness(static fn (): array => ['status' => 200, 'body' => []]);
        $raw = '{}';
        $staleTs = spUtcRfc3339(-1200);
        $wh1 = $h['payments']->handleWebhook($raw, ['x-sfpy-signature' => spSignV2($raw, $staleTs, $webhookSecretRaw), 'x-sfpy-timestamp' => $staleTs]);
        spAssertSame(401, $wh1['status'], 'Stale timestamp must return 401');

        $epochTs = (string) time();
        $wh2 = $h['payments']->handleWebhook($raw, ['x-sfpy-signature' => spSignV2($raw, $epochTs, $webhookSecretRaw), 'x-sfpy-timestamp' => $epochTs]);
        spAssertSame(401, $wh2['status'], 'Raw Unix epoch timestamp must return 401');
    };

    $tests['6. Cancelled/Failed/Expired Safepay orders leave stock untouched even after admin Cancel update (zero phantom inflation)'] = static function () use ($buildHarness, $baseOrderPayload, $webhookSecretRaw): void {
        foreach (['TRACKER_CANCELLED' => 'Cancelled', 'TRACKER_FAILED' => 'Failed', 'TRACKER_EXPIRED' => 'Expired'] as $gwState => $expectedStatus) {
            $token = 'track_' . strtolower($expectedStatus);
            $storeRef = null;
            $h = $buildHarness(static function (string $m, string $url) use ($gwState, $token, &$storeRef): array {
                if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => $token]]];
                if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_1']];
                $ord = array_values($storeRef['orders'] ?? [])[0] ?? [];
                return ['status' => 200, 'body' => ['data' => [
                    'tracker' => $token,
                    'state' => $gwState,
                    'metadata' => ['order_id' => $ord['orderNumber'] ?? ''],
                ]]];
            });
            $storeRef = &$h['store'];

            $init = $h['payments']->initiate($baseOrderPayload);
            $raw = json_encode(['data' => ['tracker' => $token, 'metadata' => ['order_id' => $init['body']['order']['orderNumber']]]]);
            $ts = spUtcRfc3339();
            $wh = $h['payments']->handleWebhook($raw, [
                'x-sfpy-signature' => spSignV2($raw, $ts, $webhookSecretRaw),
                'x-sfpy-timestamp' => $ts,
                'x-sfpy-event-id' => 'evt_' . $expectedStatus,
            ]);
            spAssertSame($expectedStatus, $wh['body']['paymentStatus'], "Expected {$expectedStatus}");
            spAssertSame('Cancelled', $wh['body']['orderStatus'], 'Expected Cancelled');
            spAssertSame(10, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Stock must stay 10');

            // Admin opens order and re-saves Cancelled -> MUST NOT inflate stock to 12!
            $ordId = (string) $init['body']['order']['id'];
            $adm = $h['orders']->updateStatus($ordId, ['orderStatus' => 'Cancelled', 'adminNote' => 'Confirmed cancelled']);
            spAssertSame(200, $adm['status'], 'Admin cancel update expected 200');
            spAssertSame(10, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Zero phantom stock inflation allowed');
        }
    };

    $tests['7. Amount mismatch in Reporter response flags Failed and leaves stock untouched'] = static function () use ($buildHarness, $baseOrderPayload, $webhookSecretRaw): void {
        $storeRef = null;
        $h = $buildHarness(static function (string $m, string $url) use (&$storeRef): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_amt_1']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_amt_1']];
            $ord = array_values($storeRef['orders'] ?? [])[0] ?? [];
            return ['status' => 200, 'body' => ['data' => [
                'tracker' => 'track_amt_1',
                'state' => 'TRACKER_ENDED',
                'purchase_totals' => ['quote_amount' => ['amount' => 100, 'currency' => 'PKR']],
                'metadata' => ['order_id' => $ord['orderNumber'] ?? ''],
            ]]];
        });
        $storeRef = &$h['store'];

        $init = $h['payments']->initiate($baseOrderPayload);
        $raw = json_encode(['data' => ['tracker' => 'track_amt_1']]);
        $ts = spUtcRfc3339();
        $wh = $h['payments']->handleWebhook($raw, ['x-sfpy-signature' => spSignV2($raw, $ts, $webhookSecretRaw), 'x-sfpy-timestamp' => $ts, 'x-sfpy-event-id' => 'evt_amt']);
        spAssertSame('Failed', $wh['body']['paymentStatus'], 'Tampered amount must fail verification');
        spAssertSame(10, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Stock must stay 10');
    };

    $tests['8. Mismatched object metadata.order_id rejects settlement as Failed'] = static function () use ($buildHarness, $baseOrderPayload, $webhookSecretRaw): void {
        $h = $buildHarness(static function (string $m, string $url): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_ord_1']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_ord_1']];
            return ['status' => 200, 'body' => ['data' => [
                'tracker' => 'track_ord_1',
                'state' => 'TRACKER_ENDED',
                'purchase_totals' => ['quote_amount' => ['amount' => 351000, 'currency' => 'PKR']],
                'metadata' => ['order_id' => ['key' => 'order_id', 'value' => 'ZDS-WRONG-ORDER']],
            ]]];
        });

        $h['payments']->initiate($baseOrderPayload);
        $raw = json_encode(['data' => ['tracker' => 'track_ord_1']]);
        $ts = spUtcRfc3339();
        $wh = $h['payments']->handleWebhook($raw, ['x-sfpy-signature' => spSignV2($raw, $ts, $webhookSecretRaw), 'x-sfpy-timestamp' => $ts, 'x-sfpy-event-id' => 'evt_wrong']);
        spAssertSame('Failed', $wh['body']['paymentStatus'], 'Wrong order_id must mark Failed');
    };

    $tests['9. Mid-checkout depletion flags fulfillmentReviewRequired=true & stockDeducted=false; admin cancel does not inflate stock'] = static function () use ($buildHarness, $baseOrderPayload, $webhookSecretRaw): void {
        $storeRef = null;
        $h = $buildHarness(static function (string $m, string $url) use (&$storeRef): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_oos_1']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_oos_1']];
            $ord = array_values($storeRef['orders'] ?? [])[0] ?? [];
            return ['status' => 200, 'body' => ['data' => [
                'tracker' => 'track_oos_1',
                'state' => 'TRACKER_ENDED',
                'reference' => 'CHRG-OOS',
                'purchase_totals' => ['quote_amount' => ['amount' => 351000, 'currency' => 'PKR']],
                'metadata' => ['order_id' => $ord['orderNumber'] ?? ''],
            ]]];
        });
        $storeRef = &$h['store'];

        $init = $h['payments']->initiate($baseOrderPayload);
        $h['store']['products']['prod-1']['variants'][0]['stock'] = 1;
        $raw = json_encode(['data' => ['tracker' => 'track_oos_1']]);
        $ts = spUtcRfc3339();
        $wh = $h['payments']->handleWebhook($raw, ['x-sfpy-signature' => spSignV2($raw, $ts, $webhookSecretRaw), 'x-sfpy-timestamp' => $ts, 'x-sfpy-event-id' => 'evt_oos']);
        spAssertSame('Paid', $wh['body']['paymentStatus'], 'Order must still record Paid');
        $ord = array_values($h['store']['orders'])[0];
        spAssertSame(true, $ord['fulfillmentReviewRequired'], 'Expected fulfillmentReviewRequired=true');
        spAssertSame(false, $ord['stockDeducted'], 'Expected stockDeducted=false');

        $h['orders']->updateStatus((string) $init['body']['order']['id'], ['orderStatus' => 'Cancelled', 'adminNote' => 'Out of stock refund']);
        spAssertSame(1, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Admin cancelling shortage order must NOT inflate stock');
    };

    $tests['10. getStatus enforces cryptographic trackingToken and keeps unpaid return Pending'] = static function () use ($buildHarness, $baseOrderPayload): void {
        $storeRef = null;
        $h = $buildHarness(static function (string $m, string $url) use (&$storeRef): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_ret_1']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_ret_1']];
            $ord = array_values($storeRef['orders'] ?? [])[0] ?? [];
            return ['status' => 200, 'body' => ['data' => [
                'tracker' => 'track_ret_1',
                'state' => 'TRACKER_STARTED',
                'metadata' => ['order_id' => $ord['orderNumber'] ?? ''],
            ]]];
        });
        $storeRef = &$h['store'];

        $init = $h['payments']->initiate($baseOrderPayload);
        $bad = $h['payments']->getStatus(['orderNumber' => $init['body']['order']['orderNumber'], 'trackingToken' => 'forged']);
        spAssertSame(404, $bad['status'], 'Wrong trackingToken must return 404');

        $ok = $h['payments']->getStatus(['orderNumber' => $init['body']['order']['orderNumber'], 'trackingToken' => $init['body']['trackingToken']]);
        spAssertSame(200, $ok['status'], 'Expected HTTP 200');
        spAssertSame('Pending', $ok['body']['order']['paymentStatus'], 'Unpaid return must stay Pending');
    };

    $tests['11. Delayed webhook after getStatus settlement never double-deducts stock'] = static function () use ($buildHarness, $baseOrderPayload, $webhookSecretRaw): void {
        $storeRef = null;
        $h = $buildHarness(static function (string $m, string $url) use (&$storeRef): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_race_1']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_race_1']];
            $ord = array_values($storeRef['orders'] ?? [])[0] ?? [];
            return ['status' => 200, 'body' => ['data' => [
                'tracker' => 'track_race_1',
                'state' => 'TRACKER_ENDED',
                'reference' => 'CHRG-RACE',
                'purchase_totals' => ['quote_amount' => ['amount' => 351000, 'currency' => 'PKR']],
                'metadata' => ['order_id' => $ord['orderNumber'] ?? ''],
            ]]];
        });
        $storeRef = &$h['store'];

        $init = $h['payments']->initiate($baseOrderPayload);
        $st = $h['payments']->getStatus(['orderNumber' => $init['body']['order']['orderNumber'], 'trackingToken' => $init['body']['trackingToken']]);
        spAssertSame('Paid', $st['body']['order']['paymentStatus'], 'getStatus must settle Paid');
        spAssertSame(8, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Stock deducted once to 8');

        $raw = json_encode(['data' => ['tracker' => 'track_race_1']]);
        $ts = spUtcRfc3339();
        $wh = $h['payments']->handleWebhook($raw, [
            'x-sfpy-signature' => spSignV2($raw, $ts, $webhookSecretRaw),
            'x-sfpy-timestamp' => $ts,
            'x-sfpy-event-id' => 'evt_late_paid',
            'x-sfpy-event-type' => 'payment.completed',
        ]);
        spAssertSame(200, $wh['status'], 'Late webhook acknowledged 200');
        spAssertSame(8, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Stock must NOT double-deduct');
        spAssertSame(1, $h['store']['coupons']['SHAHI10']['usageCount'], 'Coupon must NOT double-increment');
    };

    $tests['12. refund.completed overrides immutable TRACKER_ENDED: restores stock once pre-shipment, never auto-restores post-shipment'] = static function () use ($buildHarness, $baseOrderPayload, $webhookSecretRaw): void {
        // Pre-shipment refund restores stock 8 -> 10
        $storeRef = null;
        $h = $buildHarness(static function (string $m, string $url) use (&$storeRef): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_ref_pre']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_ref']];
            $ord = array_values($storeRef['orders'] ?? [])[0] ?? [];
            return ['status' => 200, 'body' => ['data' => [
                'tracker' => 'track_ref_pre',
                'state' => 'TRACKER_ENDED',
                'reference' => 'CHRG-REF',
                'purchase_totals' => ['quote_amount' => ['amount' => 351000, 'currency' => 'PKR']],
                'metadata' => ['order_id' => $ord['orderNumber'] ?? ''],
            ]]];
        });
        $storeRef = &$h['store'];
        $h['payments']->initiate($baseOrderPayload);
        $ts = spUtcRfc3339();
        $paidRaw = json_encode(['data' => ['tracker' => 'track_ref_pre']]);
        $h['payments']->handleWebhook($paidRaw, ['x-sfpy-signature' => spSignV2($paidRaw, $ts, $webhookSecretRaw), 'x-sfpy-timestamp' => $ts, 'x-sfpy-event-id' => 'evt_rp_1', 'x-sfpy-event-type' => 'payment.completed']);
        spAssertSame(8, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Stock must be 8 after Paid');

        $refRaw = json_encode(['identifier' => 'evt_rf_1', 'webhook_event_type' => 'refund.completed', 'subject' => ['payment' => ['tracker' => 'track_ref_pre']]]);
        $rfRes = $h['payments']->handleWebhook($refRaw, ['x-sfpy-signature' => spSignV2($refRaw, $ts, $webhookSecretRaw), 'x-sfpy-timestamp' => $ts, 'x-sfpy-event-id' => 'evt_rf_1', 'x-sfpy-event-type' => 'refund.completed']);
        spAssertSame('Refunded', $rfRes['body']['paymentStatus'], 'Pre-shipment refund must mark Refunded');
        spAssertSame('Cancelled', $rfRes['body']['orderStatus'], 'Pre-shipment refund must mark Cancelled');
        spAssertSame(10, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Stock restored once to 10');

        // Post-shipment refund does NOT auto-restore stock
        $ordId = array_keys($h['store']['orders'])[0];
        $h['store']['orders'][$ordId]['orderStatus'] = 'Shipped';
        $h['store']['orders'][$ordId]['stockRestored'] = false;
        $h['store']['products']['prod-1']['variants'][0]['stock'] = 8;
        $refRaw2 = json_encode(['identifier' => 'evt_rf_post', 'webhook_event_type' => 'refund.completed', 'subject' => ['payment' => ['tracker' => 'track_ref_pre']]]);
        $rfPost = $h['payments']->handleWebhook($refRaw2, ['x-sfpy-signature' => spSignV2($refRaw2, $ts, $webhookSecretRaw), 'x-sfpy-timestamp' => $ts, 'x-sfpy-event-id' => 'evt_rf_post', 'x-sfpy-event-type' => 'refund.completed']);
        spAssertSame('Refunded', $rfPost['body']['paymentStatus'], 'Post-shipment refund must mark Refunded');
        spAssertSame('Shipped', $rfPost['body']['orderStatus'], 'Post-shipment refund must stay Shipped for inspection');
        spAssertSame(8, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Post-shipment refund must NOT auto-restock');
    };

    $tests['13. Informational webhook events (payment.created, refund.created) are no-ops on order state'] = static function () use ($buildHarness, $baseOrderPayload, $webhookSecretRaw): void {
        $storeRef = null;
        $h = $buildHarness(static function (string $m, string $url) use (&$storeRef): array {
            if (str_contains($url, '/order/payments/v3/')) return ['status' => 200, 'body' => ['data' => ['token' => 'track_info_1']]];
            if (str_contains($url, '/client/passport/v1/token')) return ['status' => 200, 'body' => ['data' => 'tbt_info']];
            $ord = array_values($storeRef['orders'] ?? [])[0] ?? [];
            return ['status' => 200, 'body' => ['data' => [
                'tracker' => 'track_info_1',
                'state' => 'TRACKER_ENDED',
                'purchase_totals' => ['quote_amount' => ['amount' => 351000, 'currency' => 'PKR']],
                'metadata' => ['order_id' => $ord['orderNumber'] ?? ''],
            ]]];
        });
        $storeRef = &$h['store'];
        $h['payments']->initiate($baseOrderPayload);
        $ts = spUtcRfc3339();
        $raw = json_encode(['subject' => ['payment' => ['tracker' => 'track_info_1']]]);
        $wh = $h['payments']->handleWebhook($raw, [
            'x-sfpy-signature' => spSignV2($raw, $ts, $webhookSecretRaw),
            'x-sfpy-timestamp' => $ts,
            'x-sfpy-event-id' => 'evt_info_created',
            'x-sfpy-event-type' => 'payment.created',
        ]);
        spAssertSame(200, $wh['status'], 'Expected HTTP 200');
        spAssertSame('Pending', $wh['body']['paymentStatus'], 'payment.created must not settle order');
        spAssertSame(10, $h['store']['products']['prod-1']['variants'][0]['stock'], 'Stock must stay 10');
    };

    $tests['14. Direct OrderController::create() rejects paymentMethod=Safepay with HTTP 422'] = static function () use ($buildHarness, $baseOrderPayload): void {
        $h = $buildHarness(static fn (): array => ['status' => 200, 'body' => []]);
        $payload = array_merge($baseOrderPayload, ['paymentMethod' => 'Safepay']);
        $res = $h['orders']->create($payload);
        spAssertSame(422, $res['status'], 'Direct /api/orders must reject Safepay with 422');
        spAssertSame([], $h['store']['orders'] ?? [], 'No order should be created');
    };

    $tests['15. Transient gateway failure during initiate recovers cleanly to Pending on retry with same idempotencyKey'] = static function () use ($buildHarness, $baseOrderPayload): void {
        $trackerCalls = 0;
        $h = $buildHarness(static function (string $m, string $url) use (&$trackerCalls): array {
            if (str_contains($url, '/order/payments/v3/')) {
                $trackerCalls++;
                if ($trackerCalls === 1) {
                    return ['status' => 502, 'body' => []];
                }
                return ['status' => 200, 'body' => ['data' => ['token' => 'track_retry_ok']]];
            }
            if (str_contains($url, '/client/passport/v1/token')) {
                return ['status' => 200, 'body' => ['data' => 'tbt_retry_ok']];
            }
            return ['status' => 404, 'body' => []];
        });

        $first = $h['payments']->initiate($baseOrderPayload);
        spAssertSame(502, $first['status'], 'First call should return 502 on gateway error');
        $afterFail = array_values($h['store']['orders'])[0];
        spAssertSame('Failed', $afterFail['paymentStatus'], 'Order compensated to Failed');
        spAssertSame('Cancelled', $afterFail['orderStatus'], 'Order compensated to Cancelled');

        $second = $h['payments']->initiate($baseOrderPayload);
        spAssertSame(201, $second['status'], 'Retry should recover cleanly with 201');
        spAssertSame('Pending', $second['body']['order']['paymentStatus'], 'Recovered order must reset to Pending');
        spAssertSame('Pending', $second['body']['order']['orderStatus'], 'Recovered order status must reset to Pending');
        spAssertTrue(str_contains($second['body']['checkoutUrl'], 'beacon=track_retry_ok'), 'Recovered checkoutUrl must contain new tracker');
        spAssertSame(1, count($h['store']['orders']), 'Retry must reuse original order document');
    };

    $passed = 0;
    $failed = 0;
    echo sprintf("Running %d isolated PHP %s Safepay runtime tests...\n", count($tests), PHP_VERSION);
    foreach ($tests as $name => $fn) {
        try {
            $fn();
            $passed++;
            echo "[PASS] {$name}\n";
        } catch (Throwable $e) {
            $failed++;
            echo "[FAIL] {$name}: {$e->getMessage()}\n";
        }
    }

    // Cleanup ephemeral RSA/cache/logs directory
    $it = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($fixtures['tmpDir'], RecursiveDirectoryIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST
    );
    foreach ($it as $file) {
        if ($file->isDir()) {
            rmdir($file->getPathname());
        } else {
            unlink($file->getPathname());
        }
    }
    rmdir($fixtures['tmpDir']);

    echo sprintf("\nSummary: %d passed, %d failed (PHP %s).\n", $passed, $failed, PHP_VERSION);
    exit($failed > 0 ? 1 : 0);
}
