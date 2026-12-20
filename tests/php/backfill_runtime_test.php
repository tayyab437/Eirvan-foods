<?php
declare(strict_types=1);

/**
 * Isolated PHP 8.5 Runtime Test Suite for SettingsController::backfillMissingCatalogAdmin(),
 * FirestoreService::createDocument(), GoogleJwtService, FirebaseAuthVerifier, and AuthMiddleware.
 *
 * Uses pure mocked curl_* transport functions inside namespace Eirvan\Services and ephemeral
 * OpenSSL RSA keys in sys_get_temp_dir(). Never connects to production Firestore or live APIs.
 */

namespace Eirvan\Services {
    final class MockCurlHandle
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

    final class MockHttpTransport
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

    function curl_init(?string $url = null): MockCurlHandle
    {
        $h = new MockCurlHandle();
        if ($url !== null) {
            $h->url = $url;
        }
        return $h;
    }

    function curl_setopt_array(MockCurlHandle $handle, array $options): bool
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

    function curl_exec(MockCurlHandle $handle): string|false
    {
        MockHttpTransport::$requests[] = [
            'method' => $handle->method,
            'url' => $handle->url,
            'body' => $handle->body,
        ];

        $handler = MockHttpTransport::$handler;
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

    function curl_getinfo(MockCurlHandle $handle, int $option = 0): mixed
    {
        if ($option === CURLINFO_HTTP_CODE) {
            return $handle->lastStatus;
        }
        return ['http_code' => $handle->lastStatus];
    }

    function curl_error(MockCurlHandle $handle): string
    {
        return $handle->lastError;
    }

    function usleep(int $microseconds): void
    {
        // Instant no-op in mocked runtime tests
    }
}

namespace {
    use Eirvan\Controllers\SettingsController;
    use Eirvan\Middleware\AuthMiddleware;
    use Eirvan\Services\FirebaseAuthVerifier;
    use Eirvan\Services\FirestoreService;
    use Eirvan\Services\GoogleJwtService;
    use Eirvan\Services\LoggerService;
    use Eirvan\Services\MockHttpTransport;

    require_once __DIR__ . '/../../backend/services/LoggerService.php';
    require_once __DIR__ . '/../../backend/services/GoogleJwtService.php';
    require_once __DIR__ . '/../../backend/services/FirebaseAuthVerifier.php';
    require_once __DIR__ . '/../../backend/services/FirestoreService.php';
    require_once __DIR__ . '/../../backend/middleware/AuthMiddleware.php';
    require_once __DIR__ . '/../../backend/validators/RequestValidator.php';
    require_once __DIR__ . '/../../backend/controllers/SettingsController.php';

    final class TestFailure extends RuntimeException {}

    function assertTrue(bool $cond, string $msg): void
    {
        if (!$cond) {
            throw new TestFailure($msg);
        }
    }

    function assertSameVal(mixed $expected, mixed $actual, string $msg): void
    {
        if ($expected !== $actual) {
            throw new TestFailure(sprintf(
                "%s\nExpected: %s\nActual:   %s",
                $msg,
                var_export($expected, true),
                var_export($actual, true)
            ));
        }
    }

    function base64UrlEncode(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    function encodeTypedValue(mixed $val): array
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
        if (is_array($val)) {
            if (array_is_list($val)) {
                return ['arrayValue' => ['values' => array_map('encodeTypedValue', $val)]];
            }
            $fields = [];
            foreach ($val as $k => $v) {
                $fields[(string) $k] = encodeTypedValue($v);
            }
            return ['mapValue' => ['fields' => $fields]];
        }
        return ['stringValue' => (string) $val];
    }

    function encodeDoc(array $data): array
    {
        $fields = [];
        foreach ($data as $k => $v) {
            $fields[(string) $k] = encodeTypedValue($v);
        }
        return ['fields' => $fields];
    }

    function createEphemeralFixtures(): array
    {
        $tmpDir = sys_get_temp_dir() . '/eirvan_php85_test_' . bin2hex(random_bytes(6));
        mkdir($tmpDir . '/cache', 0750, true);
        mkdir($tmpDir . '/logs', 0750, true);

        $pkey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        if ($pkey === false) {
            throw new RuntimeException('Failed to generate ephemeral RSA key.');
        }

        $privPem = '';
        openssl_pkey_export($pkey, $privPem);

        $csr = openssl_csr_new(['commonName' => 'eirvan-test-signer.local'], $pkey);
        $cert = openssl_csr_sign($csr, null, $pkey, 7);
        $certPem = '';
        openssl_x509_export($cert, $certPem);

        $saPath = $tmpDir . '/mock-sa.json';
        file_put_contents($saPath, json_encode([
            'client_email' => 'mock-firestore-runner@test-project.iam.gserviceaccount.com',
            'private_key' => $privPem,
        ]));

        return [
            'tmpDir' => $tmpDir,
            'saPath' => $saPath,
            'privateKeyPem' => $privPem,
            'certPem' => $certPem,
            'kid' => 'mock-kid-1',
            'projectId' => 'gen-lang-client-test-only',
            'databaseId' => 'mock-db-only',
        ];
    }

    function signTestIdToken(array $fixtures, array $overrides = []): string
    {
        $now = time();
        $header = base64UrlEncode(json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => $fixtures['kid']]));
        $claims = array_merge([
            'iss' => 'https://securetoken.google.com/' . $fixtures['projectId'],
            'aud' => $fixtures['projectId'],
            'sub' => 'admin-uid-test-1',
            'email' => 'admin@test.local',
            'email_verified' => true,
            'iat' => $now - 30,
            'auth_time' => $now - 30,
            'exp' => $now + 3600,
        ], $overrides);
        $payload = base64UrlEncode(json_encode($claims));
        $sig = '';
        openssl_sign($header . '.' . $payload, $sig, $fixtures['privateKeyPem'], OPENSSL_ALGO_SHA256);
        return $header . '.' . $payload . '.' . base64UrlEncode($sig);
    }

    function buildTestStack(array $fixtures, ?string $customSaPath = null): array
    {
        $cacheDir = $fixtures['tmpDir'] . '/cache_' . bin2hex(random_bytes(4));
        mkdir($cacheDir, 0750, true);
        $logger = new LoggerService($fixtures['tmpDir'] . '/logs');
        $jwt = new GoogleJwtService($customSaPath ?? $fixtures['saPath'], $cacheDir, $logger);
        $firestore = new FirestoreService($fixtures['projectId'], $fixtures['databaseId'], $jwt, $logger);
        $verifier = new FirebaseAuthVerifier($fixtures['projectId'], $cacheDir, $logger);
        $auth = new AuthMiddleware($verifier, $firestore, $logger);
        $controller = new SettingsController($firestore, $auth);
        return compact('controller', 'firestore', 'auth', 'jwt', 'verifier', 'logger', 'cacheDir');
    }

    function registerStandardMockFirestore(
        array $fixtures,
        array &$store,
        array &$adminDocs,
        ?callable $createOverride = null,
        ?callable $oauthOverride = null
    ): void {
        MockHttpTransport::reset(static function (string $method, string $url, ?string $body) use (
            $fixtures,
            &$store,
            &$adminDocs,
            $createOverride,
            $oauthOverride
        ): array {
            // Never allow outbound calls to real hosts - every request is strictly intercepted here
            if ($url === 'https://oauth2.googleapis.com/token') {
                if ($oauthOverride !== null) {
                    return $oauthOverride();
                }
                return [
                    'status' => 200,
                    'body' => json_encode(['access_token' => 'mock-oauth-token-123', 'expires_in' => 3600]),
                ];
            }

            if ($url === 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com') {
                return [
                    'status' => 200,
                    'headers' => ['Cache-Control: public, max-age=3600'],
                    'body' => json_encode([$fixtures['kid'] => $fixtures['certPem']]),
                ];
            }

            $prefix = sprintf(
                'https://firestore.googleapis.com/v1/projects/%s/databases/%s/documents/',
                rawurlencode($fixtures['projectId']),
                rawurlencode($fixtures['databaseId'])
            );
            if (!str_starts_with($url, $prefix)) {
                return ['status' => 500, 'body' => json_encode(['error' => 'Unexpected URL in test: ' . $url])];
            }

            $rel = substr($url, strlen($prefix));
            $parsed = parse_url('https://mock.local/' . $rel);
            $pathParts = explode('/', ltrim((string) ($parsed['path'] ?? ''), '/'));
            $col = rawurldecode($pathParts[0] ?? '');
            $pathDocId = isset($pathParts[1]) ? rawurldecode($pathParts[1]) : null;
            parse_str((string) ($parsed['query'] ?? ''), $query);
            $docIdParam = isset($query['documentId']) ? (string) $query['documentId'] : null;

            if ($method === 'GET' && $col === 'admins' && $pathDocId !== null) {
                if (!isset($adminDocs[$pathDocId])) {
                    return ['status' => 404, 'body' => json_encode(['error' => ['status' => 'NOT_FOUND']])];
                }
                return ['status' => 200, 'body' => json_encode(encodeDoc($adminDocs[$pathDocId]))];
            }

            if ($method === 'POST' && $docIdParam !== null) {
                if ($createOverride !== null) {
                    $custom = $createOverride($col, $docIdParam, $body);
                    if ($custom !== null) {
                        return $custom;
                    }
                }
                if (!isset($store[$col])) {
                    $store[$col] = [];
                }
                if (array_key_exists($docIdParam, $store[$col])) {
                    return [
                        'status' => 409,
                        'body' => json_encode(['error' => ['code' => 409, 'status' => 'ALREADY_EXISTS']]),
                    ];
                }
                $store[$col][$docIdParam] = ['id' => $docIdParam, '_createdByMock' => true];
                return [
                    'status' => 200,
                    'body' => json_encode(encodeDoc($store[$col][$docIdParam])),
                ];
            }

            throw new RuntimeException('Forbidden Firestore method/route in backfill runtime test: ' . $method . ' ' . $url);
        });
    }

    function assertResponseInvariants(array $res): void
    {
        $body = $res['body'];
        assertSameVal(count($body['created']), count($body['createdIds']), 'created and createdIds length mismatch');
        assertSameVal($body['totalCreated'], count($body['created']), 'totalCreated mismatch');
        assertSameVal(count($body['skipped']), count($body['skippedIds']), 'skipped and skippedIds length mismatch');
        assertSameVal($body['totalSkipped'], count($body['skipped']), 'totalSkipped mismatch');
        assertSameVal(count($body['failed']), count($body['failedIds']), 'failed and failedIds length mismatch');
        assertSameVal($body['totalFailed'], count($body['failed']), 'totalFailed mismatch');
        assertSameVal(
            $body['totalCreated'] + $body['totalSkipped'] + $body['totalFailed'],
            $body['totalAttempted'],
            'totalAttempted sum mismatch'
        );
        assertSameVal($body['totalCreated'], $body['createdMissingDocs'], 'createdMissingDocs mismatch');

        foreach ($body['created'] as $idx => $entry) {
            assertSameVal($entry['id'], $body['createdIds'][$idx], 'created ID alignment mismatch');
        }
        foreach ($body['skipped'] as $idx => $entry) {
            assertSameVal('ALREADY_EXISTS', $entry['reason'], 'skipped reason must be ALREADY_EXISTS');
            assertSameVal($entry['id'], $body['skippedIds'][$idx], 'skipped ID alignment mismatch');
        }
        foreach ($body['failed'] as $idx => $entry) {
            assertTrue(is_string($entry['error']) && $entry['error'] !== '', 'failed entry missing error message');
            assertSameVal($entry['id'], $body['failedIds'][$idx], 'failed ID alignment mismatch');
        }

        if ($body['totalFailed'] === 0) {
            assertSameVal(200, $res['status'], '0 failures must map to HTTP 200');
            assertSameVal(true, $body['success'], '0 failures must have success=true');
            assertSameVal(null, $body['errorSummary'], '0 failures must have errorSummary=null');
        } elseif ($body['totalCreated'] > 0 || $body['totalSkipped'] > 0) {
            assertSameVal(207, $res['status'], 'mixed failure must map to HTTP 207');
            assertSameVal(false, $body['success'], 'mixed failure must have success=false');
            assertTrue(is_string($body['errorSummary']) && $body['errorSummary'] !== '', 'mixed failure missing errorSummary');
        } else {
            assertSameVal(500, $res['status'], 'total failure must map to HTTP 500');
            assertSameVal(false, $body['success'], 'total failure must have success=false');
            assertTrue(is_string($body['errorSummary']) && $body['errorSummary'] !== '', 'total failure missing errorSummary');
        }
    }

    function assertZeroMutatingMethods(): void
    {
        foreach (MockHttpTransport::$requests as $req) {
            assertTrue(
                in_array($req['method'], ['GET', 'POST'], true),
                'Disallowed HTTP method executed: ' . $req['method'] . ' ' . $req['url']
            );
            assertTrue(
                !str_contains($req['url'], 'eirvanfoods.com'),
                'Attempted call to live production host: ' . $req['url']
            );
        }
    }

    function runForkedAuthCheck(callable $fn): array
    {
        $sockets = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, STREAM_IPPROTO_IP);
        assertTrue(is_array($sockets), 'Failed to create socket pair');

        $pid = pcntl_fork();
        if ($pid === 0) {
            fclose($sockets[0]);
            ob_start();
            register_shutdown_function(static function () use ($sockets): void {
                $output = (string) ob_get_clean();
                $code = http_response_code();
                fwrite(
                    $sockets[1],
                    json_encode([
                        'status' => is_int($code) ? $code : null,
                        'body' => json_decode(trim($output), true),
                        'raw' => trim($output),
                    ])
                );
                fclose($sockets[1]);
            });
            $fn();
            exit(0);
        }

        fclose($sockets[1]);
        $childOut = stream_get_contents($sockets[0]);
        fclose($sockets[0]);
        $status = 0;
        pcntl_waitpid($pid, $status);
        $decoded = json_decode((string) $childOut, true);
        return is_array($decoded) ? $decoded : ['status' => null, 'body' => null, 'raw' => (string) $childOut];
    }

    $fixtures = createEphemeralFixtures();
    $adminToken = signTestIdToken($fixtures, ['sub' => 'admin-uid-test-1', 'email_verified' => true]);
    $unverifiedToken = signTestIdToken($fixtures, ['sub' => 'admin-uid-test-1', 'email_verified' => false]);
    $nonAdminToken = signTestIdToken($fixtures, ['sub' => 'customer-uid-99', 'email_verified' => true]);

    $adminDocs = [
        'admin-uid-test-1' => ['active' => true, 'role' => 'super_admin'],
        'customer-uid-99' => ['active' => false, 'role' => 'admin'],
    ];

    $tests = [];

    $tests['1. Successful create-only write across all 4 collections returns HTTP 200'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $store = [];
        registerStandardMockFirestore($fixtures, $store, $adminDocs);
        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'categories' => [['id' => 'mixed'], ['id' => 'nuts']],
            'shahiBoxes' => [['id' => 'box-olive-luxe']],
            'shahiIngredients' => [['id' => 'ing-cashew']],
            'products' => [['id' => 'prod-1']],
        ]);

        assertSameVal(200, $res['status'], 'Expected HTTP 200');
        assertResponseInvariants($res);
        assertSameVal(5, $res['body']['totalCreated'], 'Expected 5 created');
        assertSameVal(['mixed', 'nuts', 'box-olive-luxe', 'ing-cashew', 'prod-1'], $res['body']['createdIds'], 'createdIds mismatch');
        assertZeroMutatingMethods();
    };

    $tests['2. Exact Firestore HTTP 409 / ALREADY_EXISTS skips without overwriting existing docs'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $originalProd = ['id' => 'prod-8', 'origin' => 'ORIGINAL_PFA_ORIGIN', 'imageUrl' => 'LIVE_URL'];
        $originalIng = ['id' => 'ing-chilgoza', 'stockGrams' => 10000];
        $store = [
            'products' => ['prod-8' => $originalProd],
            'shahi_ingredients' => ['ing-chilgoza' => $originalIng],
        ];
        registerStandardMockFirestore($fixtures, $store, $adminDocs);
        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'categories' => [],
            'shahiBoxes' => [],
            'shahiIngredients' => [['id' => 'ing-chilgoza', 'stockGrams' => 1]],
            'products' => [['id' => 'prod-8', 'origin' => 'MUTATED', 'imageUrl' => 'MUTATED']],
        ]);

        assertSameVal(200, $res['status'], 'Expected HTTP 200');
        assertResponseInvariants($res);
        assertSameVal(0, $res['body']['totalCreated'], 'Must create 0');
        assertSameVal(2, $res['body']['totalSkipped'], 'Must skip 2');
        assertSameVal(['ing-chilgoza', 'prod-8'], $res['body']['skippedIds'], 'skippedIds mismatch');
        assertSameVal($originalProd, $store['products']['prod-8'], 'Existing product was modified!');
        assertSameVal($originalIng, $store['shahi_ingredients']['ing-chilgoza'], 'Existing ingredient was modified!');
        assertZeroMutatingMethods();
    };

    $tests['3. Production-like 11 missing + 15 existing docs returns HTTP 200 with exact 26 outcomes'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $store = [
            'shahi_ingredients' => [
                'ing-mamra' => ['id' => 'ing-mamra'],
                'ing-chilgoza' => ['id' => 'ing-chilgoza'],
                'ing-walnut' => ['id' => 'ing-walnut'],
            ],
            'products' => [],
        ];
        for ($i = 1; $i <= 12; $i++) {
            $store['products']['prod-' . $i] = ['id' => 'prod-' . $i, 'preserved' => true];
        }
        registerStandardMockFirestore($fixtures, $store, $adminDocs);
        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $products = [];
        for ($i = 1; $i <= 12; $i++) {
            $products[] = ['id' => 'prod-' . $i];
        }

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'categories' => [
                ['id' => 'mixed'],
                ['id' => 'nuts'],
                ['id' => 'powders'],
                ['id' => 'dates-raisins'],
                ['id' => 'gift-boxes'],
            ],
            'shahiBoxes' => [
                ['id' => 'box-olive-luxe'],
                ['id' => 'box-pine'],
                ['id' => 'box-velvet'],
            ],
            'shahiIngredients' => [
                ['id' => 'ing-mamra'],
                ['id' => 'ing-chilgoza'],
                ['id' => 'ing-walnut'],
                ['id' => 'ing-cashew'],
                ['id' => 'ing-ajwa'],
                ['id' => 'ing-pistachio'],
            ],
            'products' => $products,
        ]);

        assertSameVal(200, $res['status'], 'Expected HTTP 200');
        assertResponseInvariants($res);
        assertSameVal(26, $res['body']['totalAttempted'], 'Expected 26 attempted');
        assertSameVal(11, $res['body']['totalCreated'], 'Expected 11 created');
        assertSameVal(15, $res['body']['totalSkipped'], 'Expected 15 skipped');
        assertSameVal(0, $res['body']['totalFailed'], 'Expected 0 failed');
        assertSameVal(true, $store['products']['prod-8']['preserved'], 'Existing prod-8 modified');
    };

    $tests['4. HTTP 401 and 403 Firestore failures map to authorization failures (never skipped)'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $store = [];
        registerStandardMockFirestore(
            $fixtures,
            $store,
            $adminDocs,
            static fn (string $col, string $docId): array => [
                'status' => $docId === 'mixed' ? 401 : 403,
                'body' => json_encode(['error' => ['message' => 'PERMISSION_DENIED']]),
            ]
        );
        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'categories' => [['id' => 'mixed'], ['id' => 'nuts']],
        ]);

        assertSameVal(500, $res['status'], 'Expected HTTP 500 on total failure');
        assertResponseInvariants($res);
        assertSameVal(0, $res['body']['totalSkipped'], '401/403 must never count as skipped');
        assertSameVal(2, $res['body']['totalFailed'], 'Expected 2 failed');
        assertSameVal(401, $res['body']['failed'][0]['status'], 'Expected status 401');
        assertSameVal('Firestore authorization failure (HTTP 401).', $res['body']['failed'][0]['error'], '401 message mismatch');
        assertSameVal(403, $res['body']['failed'][1]['status'], 'Expected status 403');
        assertSameVal('Firestore authorization failure (HTTP 403).', $res['body']['failed'][1]['error'], '403 message mismatch');
    };

    $tests['5. HTTP 422 Firestore write rejection + invalid doc ID failure classification'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $store = [];
        registerStandardMockFirestore(
            $fixtures,
            $store,
            $adminDocs,
            static fn (string $col, string $docId): array => [
                'status' => 422,
                'body' => json_encode(['error' => ['message' => 'INVALID_ARGUMENT']]),
            ]
        );
        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'categories' => [['id' => 'mixed'], ['id' => 'bad/doc/id']],
        ]);

        assertSameVal(500, $res['status'], 'Expected HTTP 500');
        assertResponseInvariants($res);
        assertSameVal(0, $res['body']['totalSkipped'], 'Must not skip');
        assertSameVal(2, $res['body']['totalFailed'], 'Expected 2 failed');
        assertSameVal(422, $res['body']['failed'][0]['status'], 'Expected status 422 from Firestore');
        assertSameVal('Firestore write failure (HTTP 422).', $res['body']['failed'][0]['error'], '422 message mismatch');
        assertSameVal(422, $res['body']['failed'][1]['status'], 'Expected status 422 from invalid doc ID');
        assertSameVal('Invalid or missing document ID.', $res['body']['failed'][1]['error'], 'Invalid doc ID message mismatch');
    };

    $tests['6. HTTP 500 and HTTP 503 Firestore errors classify cleanly as failed (never skipped)'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $store = [];
        registerStandardMockFirestore(
            $fixtures,
            $store,
            $adminDocs,
            static fn (string $col, string $docId): array => [
                'status' => $docId === 'mixed' ? 500 : 503,
                'body' => json_encode(['error' => ['message' => 'BACKEND_FAILURE']]),
            ]
        );
        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'categories' => [['id' => 'mixed'], ['id' => 'nuts']],
        ]);

        assertSameVal(500, $res['status'], 'Expected HTTP 500');
        assertResponseInvariants($res);
        assertSameVal(0, $res['body']['totalSkipped'], '500/503 must never be skipped');
        assertSameVal(500, $res['body']['failed'][0]['status'], 'Expected status 500');
        assertSameVal('Firestore write failure (HTTP 500).', $res['body']['failed'][0]['error'], '500 error mismatch');
        assertSameVal(503, $res['body']['failed'][1]['status'], 'Expected status 503');
        assertSameVal('Firestore write failure (HTTP 503).', $res['body']['failed'][1]['error'], '503 error mismatch');
    };

    $tests['7. Network failure during Firestore write throws and maps to failed (HTTP 500)'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $store = [];
        registerStandardMockFirestore(
            $fixtures,
            $store,
            $adminDocs,
            static fn (): array => [
                'false' => true,
                'status' => 0,
                'error' => 'Failed to connect to mocked firestore host: Network unreachable',
            ]
        );
        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'categories' => [['id' => 'mixed']],
        ]);

        assertSameVal(500, $res['status'], 'Expected HTTP 500');
        assertResponseInvariants($res);
        assertSameVal(1, $res['body']['totalFailed'], 'Expected 1 failed');
        assertSameVal(null, $res['body']['failed'][0]['status'], 'Network failure status must be null');
        assertSameVal('Firestore network request failed.', $res['body']['failed'][0]['error'], 'Network message mismatch');
    };

    $tests['8. Timeout exception during Firestore write maps to failed network error (never ALREADY_EXISTS)'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $store = [];
        registerStandardMockFirestore(
            $fixtures,
            $store,
            $adminDocs,
            static fn (): array => [
                'false' => true,
                'status' => 0,
                'error' => 'Operation timed out after 15000 milliseconds with 0 bytes received',
            ]
        );
        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'shahiBoxes' => [['id' => 'box-pine']],
        ]);

        assertSameVal(500, $res['status'], 'Expected HTTP 500');
        assertResponseInvariants($res);
        assertSameVal(0, $res['body']['totalSkipped'], 'Timeout must never be skipped');
        assertSameVal(1, $res['body']['totalFailed'], 'Expected 1 failed');
        assertSameVal('Firestore network request failed.', $res['body']['failed'][0]['error'], 'Timeout message mismatch');
    };

    $tests['9. Mixed created, skipped, and failed outcomes return HTTP 207 with success=false'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $store = [
            'products' => ['prod-1' => ['id' => 'prod-1']],
        ];
        registerStandardMockFirestore(
            $fixtures,
            $store,
            $adminDocs,
            static function (string $col, string $docId): ?array {
                if ($docId === 'box-pine') {
                    return [
                        'status' => 503,
                        'body' => json_encode(['error' => ['message' => 'UNAVAILABLE']]),
                    ];
                }
                return null;
            }
        );
        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'categories' => [['id' => 'mixed']], // created
            'shahiBoxes' => [['id' => 'box-pine']], // 503 failed
            'products' => [['id' => 'prod-1']], // 409 skipped
        ]);

        assertSameVal(207, $res['status'], 'Mixed outcome must return HTTP 207');
        assertResponseInvariants($res);
        assertSameVal(false, $res['body']['success'], 'HTTP 207 must have success=false');
        assertSameVal(['mixed'], $res['body']['createdIds'], 'createdIds mismatch');
        assertSameVal(['prod-1'], $res['body']['skippedIds'], 'skippedIds mismatch');
        assertSameVal(['box-pine'], $res['body']['failedIds'], 'failedIds mismatch');
    };

    $tests['10. Sensitive credential, service-account, and OAuth/JWT exceptions are sanitized'] = static function () use ($fixtures, $adminToken, &$adminDocs): void {
        $store = [];
        // Use a missing/unreadable service account path so GoogleJwtService throws on createDocument while admin auth cache is absent?
        // Actually AuthMiddleware reads /admins/{uid} using FirestoreService which ALSO uses GoogleJwtService.
        // So first allow AuthMiddleware lookup, then fail OAuth endpoint on retried/subsequent write OR pass invalid SA after seeding x509 + admin check!
        // Simplest isolated test: break OAuth token mint AFTER AuthMiddleware admin check by passing an oauthOverride counter!
        $oauthCalls = 0;
        registerStandardMockFirestore(
            $fixtures,
            $store,
            $adminDocs,
            null,
            static function () use (&$oauthCalls): array {
                $oauthCalls++;
                if ($oauthCalls === 1) {
                    return [
                        'status' => 200,
                        'body' => json_encode(['access_token' => 'short-token', 'expires_in' => 3600]),
                    ];
                }
                return [
                    'status' => 500,
                    'body' => json_encode(['error' => 'SENSITIVE_OAUTH_PRIVATE_KEY_DO_NOT_EXPOSE']),
                ];
            }
        );

        // Also return 401 on POST so FirestoreService calls getAccessToken(true) -> mintFreshToken() -> fails OAuth endpoint!
        MockHttpTransport::reset(static function (string $method, string $url, ?string $body) use (
            $fixtures,
            &$adminDocs,
            &$oauthCalls
        ): array {
            if ($url === 'https://oauth2.googleapis.com/token') {
                $oauthCalls++;
                if ($oauthCalls === 1) {
                    return [
                        'status' => 200,
                        'body' => json_encode(['access_token' => 'temp-admin-check-token', 'expires_in' => 3600]),
                    ];
                }
                return [
                    'status' => 500,
                    'body' => json_encode(['error' => 'PRIVATE_KEY_SECRET_LEAK_TEST']),
                ];
            }
            if ($url === 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com') {
                return [
                    'status' => 200,
                    'body' => json_encode([$fixtures['kid'] => $fixtures['certPem']]),
                ];
            }
            if (str_contains($url, '/documents/admins/')) {
                return ['status' => 200, 'body' => json_encode(encodeDoc($adminDocs['admin-uid-test-1']))];
            }
            // Trigger retriedAuth=true -> mintFreshToken() -> RuntimeException('Failed to obtain Google OAuth 2.0 access token.')
            return ['status' => 401, 'body' => json_encode(['error' => 'UNAUTHENTICATED'])];
        });

        $stack = buildTestStack($fixtures);
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $adminToken;

        $res = $stack['controller']->backfillMissingCatalogAdmin([
            'categories' => [['id' => 'mixed']],
        ]);

        assertSameVal(500, $res['status'], 'Expected HTTP 500');
        assertResponseInvariants($res);
        assertSameVal(0, $res['body']['totalSkipped'], 'Auth/JWT error must never skip');
        assertSameVal('Backend Google authentication failure.', $res['body']['failed'][0]['error'], 'Expected sanitized auth message');
        $json = json_encode($res);
        assertTrue(!str_contains((string) $json, 'PRIVATE_KEY_SECRET_LEAK_TEST'), 'Raw OAuth body leaked');
        assertTrue(!str_contains((string) $json, 'serviceAccount'), 'Service account details leaked');

        // Also test missing service-account credentials exception path directly via Reflection on classifyBackfillException
        $ref = new ReflectionMethod(SettingsController::class, 'classifyBackfillException');
        $secretSample = $ref->invoke(
            $stack['controller'],
            new RuntimeException('Failed to sign JWT for /private/credentials/sa.json with -----BEGIN PRIVATE KEY----- SUPERSECRET999')
        );
        assertSameVal('failed', $secretSample['kind'], 'JWT secret error must fail');
        assertSameVal('Backend Google authentication failure.', $secretSample['error'], 'JWT secret error not sanitized');

        $pathSample = $ref->invoke(
            $stack['controller'],
            new RuntimeException('Unhandled exception at /var/www/vhosts/eirvan/private/config/secrets.php line 12')
        );
        assertSameVal('failed', $pathSample['kind'], 'Arbitrary path error must fail');
        assertSameVal('Firestore document write failed.', $pathSample['error'], 'File path should be hidden behind fixed summary');
    };

    $tests['11. Unauthorized, unverified-email, forged-JWT, and inactive-admin requests are rejected by real AuthMiddleware'] = static function () use ($fixtures, $unverifiedToken, $nonAdminToken, &$adminDocs): void {
        // Case A: Missing bearer token
        $storeA = [];
        registerStandardMockFirestore($fixtures, $storeA, $adminDocs);
        $stackA = buildTestStack($fixtures);
        unset($_SERVER['HTTP_AUTHORIZATION']);
        $resA = runForkedAuthCheck(static function () use ($stackA): void {
            $stackA['controller']->backfillMissingCatalogAdmin(['categories' => [['id' => 'mixed']]]);
        });
        assertSameVal(false, $resA['body']['success'] ?? null, 'Missing auth should deny');
        assertSameVal('Authentication required.', $resA['body']['error'] ?? null, 'Expected 401 auth error');

        // Case B: Forged / tampered JWT signature
        $tampered = $nonAdminToken . 'tampered';
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $tampered;
        $resB = runForkedAuthCheck(static function () use ($stackA): void {
            $stackA['controller']->backfillMissingCatalogAdmin(['categories' => [['id' => 'mixed']]]);
        });
        assertSameVal(false, $resB['body']['success'] ?? null, 'Tampered JWT should deny');
        assertSameVal('Invalid or expired authentication token.', $resB['body']['error'] ?? null, 'Expected invalid token error');

        // Case C: Authenticated JWT with email_verified=false -> 403
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $unverifiedToken;
        $resC = runForkedAuthCheck(static function () use ($stackA): void {
            $stackA['controller']->backfillMissingCatalogAdmin(['categories' => [['id' => 'mixed']]]);
        });
        assertSameVal(false, $resC['body']['success'] ?? null, 'Unverified email should deny');
        assertSameVal('Administrator authorization required.', $resC['body']['error'] ?? null, 'Expected 403 admin error');

        // Case D: Authenticated verified user whose /admins/{uid} has active=false -> 403
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $nonAdminToken;
        $resD = runForkedAuthCheck(static function () use ($stackA): void {
            $stackA['controller']->backfillMissingCatalogAdmin(['categories' => [['id' => 'mixed']]]);
        });
        assertSameVal(false, $resD['body']['success'] ?? null, 'Inactive admin should deny');
        assertSameVal('Administrator authorization required.', $resD['body']['error'] ?? null, 'Expected 403 admin error');

        // Also assert evaluateAdminAccess exact statuses cleanly for verified vs unverified/inactive/invalid role
        $evalUnverified = $stackA['auth']->evaluateAdminAccess(['uid' => 'admin-uid-test-1', 'emailVerified' => false]);
        assertSameVal(['isAdmin' => false, 'authStatus' => 'email_unverified'], $evalUnverified, 'Expected email_unverified');
        $evalInactive = $stackA['auth']->evaluateAdminAccess(['uid' => 'customer-uid-99', 'emailVerified' => true]);
        assertSameVal(['isAdmin' => false, 'authStatus' => 'inactive_admin'], $evalInactive, 'Expected inactive_admin');
        $evalMissing = $stackA['auth']->evaluateAdminAccess(['uid' => 'nonexistent-uid', 'emailVerified' => true]);
        assertSameVal(['isAdmin' => false, 'authStatus' => 'missing_admin_doc'], $evalMissing, 'Expected missing_admin_doc');
        $evalValid = $stackA['auth']->evaluateAdminAccess(['uid' => 'admin-uid-test-1', 'emailVerified' => true]);
        assertSameVal(['isAdmin' => true, 'authStatus' => 'authorized'], $evalValid, 'Expected authorized');

        // Confirm zero writes occurred during any unauthorized request
        assertSameVal([], $storeA, 'No Firestore writes allowed when unauthorized');
    };

    $lines = [sprintf("Running %d isolated PHP %s runtime tests...", count($tests), PHP_VERSION)];
    $passed = 0;
    $failedCount = 0;

    foreach ($tests as $name => $fn) {
        try {
            $fn();
            $passed++;
            $lines[] = "[PASS] {$name}";
        } catch (Throwable $e) {
            $failedCount++;
            $lines[] = "[FAIL] {$name}: {$e->getMessage()}";
        }
    }

    foreach ($lines as $line) {
        echo $line . "\n";
    }

    // Cleanup temporary ephemeral RSA/log directory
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

    echo sprintf("\nSummary: %d passed, %d failed (PHP %s).\n", $passed, $failedCount, PHP_VERSION);
    exit($failedCount > 0 ? 1 : 0);
}
