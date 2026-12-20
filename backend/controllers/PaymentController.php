<?php
declare(strict_types=1);

namespace Eirvan\Controllers;

use Eirvan\Middleware\RateLimitMiddleware;
use Eirvan\Services\FirestoreService;
use Eirvan\Services\LoggerService;
use Eirvan\Services\SafepayService;
use Eirvan\Validators\RequestValidator;
use RuntimeException;

/**
 * Handles Safepay Hosted Checkout initiation, HMAC-SHA256 webhook verification,
 * Reporter API server-to-server status verification, and atomic order fulfillment.
 */
final class PaymentController
{
    public function __construct(
        private FirestoreService $firestore,
        private OrderController $orders,
        private SafepayService $safepay,
        private RateLimitMiddleware $rateLimit,
        private LoggerService $logger
    ) {}

    /**
     * POST /api/payments/initiate
     * Creates an authoritative pending order (stock validated live, deduction deferred until Paid)
     * and returns a Safepay hosted checkout URL.
     */
    public function initiate(array $input): array
    {
        $this->rateLimit->enforce('payments_initiate', 15, 600);

        $input['paymentMethod'] = 'Safepay';
        $errors = RequestValidator::validateOrderPayload($input);
        if (!empty($errors)) {
            return ['status' => 422, 'body' => ['success' => false, 'error' => implode(' ', $errors)]];
        }

        if (!$this->safepay->isConfigured()) {
            return [
                'status' => 503,
                'body' => [
                    'success' => false,
                    'error' => 'Online card and wallet checkout is not configured yet. Please select Cash on Delivery or Direct Bank Transfer.',
                ],
            ];
        }

        $idempotencyKey = RequestValidator::cleanString($input['idempotencyKey'], 128);
        $couponCode = strtoupper(preg_replace('/[^A-Z0-9_\-]/', '', trim((string) ($input['couponCode'] ?? ''))) ?? '');
        $requestHash = $this->orders->computeOrderFingerprint($input, $couponCode);

        $existingIdem = $this->firestore->getDocument('order_idempotency', $idempotencyKey);
        if (is_array($existingIdem) && !empty($existingIdem['orderId'])) {
            $storedHash = (string) ($existingIdem['requestHash'] ?? '');
            if ($storedHash !== '' && !hash_equals($storedHash, $requestHash)) {
                return [
                    'status' => 409,
                    'body' => [
                        'success' => false,
                        'error' => 'Idempotency key was already used for a different order payload. Please refresh and try again.',
                    ],
                ];
            }
            $existingOrder = $this->firestore->getDocument('orders', (string) $existingIdem['orderId']);
            if (is_array($existingOrder)) {
                $existingCheckoutUrl = (string) ($existingOrder['gatewayCheckoutUrl'] ?? '');
                if (($existingOrder['paymentStatus'] ?? 'Pending') === 'Paid') {
                    return [
                        'status' => 200,
                        'body' => [
                            'success' => true,
                            'idempotentReplay' => true,
                            'alreadyPaid' => true,
                            'order' => $this->orders->sanitizeOrderForCustomer($existingOrder),
                        ],
                    ];
                }
                if ($existingCheckoutUrl !== '' && ($existingOrder['paymentStatus'] ?? 'Pending') === 'Pending') {
                    return [
                        'status' => 200,
                        'body' => [
                            'success' => true,
                            'idempotentReplay' => true,
                            'order' => $this->orders->sanitizeOrderForCustomer($existingOrder),
                            'checkoutUrl' => $existingCheckoutUrl,
                            'trackerToken' => (string) ($existingOrder['gatewayTrackerToken'] ?? ''),
                        ],
                    ];
                }
            }
        }

        try {
            $env = $this->safepay->getEnvironment();
            $created = $this->firestore->runTransaction(function (string $tx) use ($input, $idempotencyKey, $requestHash, $env) {
                $idemTxDoc = $this->firestore->getDocument('order_idempotency', $idempotencyKey, $tx);
                if (is_array($idemTxDoc) && !empty($idemTxDoc['orderId'])) {
                    $storedTxHash = (string) ($idemTxDoc['requestHash'] ?? '');
                    if ($storedTxHash !== '' && !hash_equals($storedTxHash, $requestHash)) {
                        throw new RuntimeException('CONFLICT:Idempotency key was already used for a different order payload.');
                    }
                    $replayOrder = $this->firestore->getDocument('orders', (string) $idemTxDoc['orderId'], $tx);
                    if (is_array($replayOrder)) {
                        return [
                            'writes' => [],
                            'result' => [
                                'replay' => true,
                                'order' => $replayOrder,
                                'trackingToken' => null,
                            ],
                        ];
                    }
                }

                $plan = $this->orders->prepareOrderTransactionPlan($input, $tx, false, [
                    'paymentMethod' => 'Safepay',
                    'paymentStatus' => 'Pending',
                    'orderStatus' => 'Pending',
                    'paymentProcessed' => false,
                    'gatewayProvider' => 'safepay',
                    'gatewayEnvironment' => $env,
                ]);

                return [
                    'writes' => $plan['writes'],
                    'result' => [
                        'replay' => false,
                        'order' => $plan['order'],
                        'trackingToken' => $plan['trackingToken'],
                    ],
                ];
            });

            $order = $created['order'];
            $trackingToken = $created['trackingToken'];
            if (!empty($created['replay']) && !empty($order['gatewayCheckoutUrl'])) {
                return [
                    'status' => 200,
                    'body' => [
                        'success' => true,
                        'idempotentReplay' => true,
                        'order' => $this->orders->sanitizeOrderForCustomer($order),
                        'checkoutUrl' => (string) $order['gatewayCheckoutUrl'],
                        'trackerToken' => (string) ($order['gatewayTrackerToken'] ?? ''),
                    ],
                ];
            }

            $orderId = (string) ($order['id'] ?? '');
            $orderNumber = (string) ($order['orderNumber'] ?? '');
            $redirectBase = $this->safepay->getRedirectBaseUrl();
            $redirectUrl = $redirectBase . '/track?' . http_build_query([
                'gatewayReturn' => '1',
                'ref' => $orderNumber,
                'token' => (string) $trackingToken,
            ], '', '&', PHP_QUERY_RFC3986);
            $cancelUrl = $redirectBase . '/checkout?' . http_build_query([
                'gatewayCancelled' => '1',
                'ref' => $orderNumber,
                'token' => (string) $trackingToken,
            ], '', '&', PHP_QUERY_RFC3986);

            try {
                $session = $this->safepay->createCheckoutSession($order, $redirectUrl, $cancelUrl);
            } catch (\Throwable $gatewayErr) {
                // Compensate failed session init cleanly without deducting stock
                try {
                    $notes = is_array($order['internalNotes'] ?? null) ? $order['internalNotes'] : [];
                    $notes[] = '[' . gmdate('Y-m-d') . '] Safepay checkout session initiation failed.';
                    $this->firestore->patchDocument('orders', $orderId, [
                        'paymentStatus' => 'Failed',
                        'orderStatus' => 'Cancelled',
                        'internalNotes' => $notes,
                    ]);
                } catch (\Throwable) {
                    // Best-effort cleanup
                }
                throw $gatewayErr;
            }

            $this->firestore->patchDocument('orders', $orderId, [
                'paymentStatus' => 'Pending',
                'orderStatus' => 'Pending',
                'gatewayTrackerToken' => $session['trackerToken'],
                'gatewayCheckoutUrl' => $session['checkoutUrl'],
                'gatewayEnvironment' => $session['environment'],
            ]);

            $order['paymentStatus'] = 'Pending';
            $order['orderStatus'] = 'Pending';
            $order['gatewayTrackerToken'] = $session['trackerToken'];
            $order['gatewayEnvironment'] = $session['environment'];

            $this->logger->info('safepay_session_created', [
                'orderId' => $orderId,
                'orderNumber' => $orderNumber,
                'environment' => $session['environment'],
                'totalAmount' => $order['totalAmount'] ?? 0,
            ]);

            $body = [
                'success' => true,
                'order' => $this->orders->sanitizeOrderForCustomer($order),
                'checkoutUrl' => $session['checkoutUrl'],
                'trackerToken' => $session['trackerToken'],
                'environment' => $session['environment'],
            ];
            if (!empty($trackingToken)) {
                $body['trackingToken'] = $trackingToken;
            }

            return ['status' => 201, 'body' => $body];
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            if (str_starts_with($msg, 'VALIDATION:')) {
                return ['status' => 400, 'body' => ['success' => false, 'error' => substr($msg, 11)]];
            }
            if (str_starts_with($msg, 'STOCK:') || str_starts_with($msg, 'CONFLICT:')) {
                return ['status' => 409, 'body' => ['success' => false, 'error' => preg_replace('/^(STOCK|CONFLICT):/', '', $msg)]];
            }
            if ($msg === 'TRANSACTION_CONFLICT') {
                return ['status' => 409, 'body' => ['success' => false, 'error' => 'Inventory changed while preparing payment. Please try again.']];
            }
            if (str_starts_with($msg, 'GATEWAY_NOT_CONFIGURED:')) {
                return ['status' => 503, 'body' => ['success' => false, 'error' => substr($msg, 23)]];
            }
            if (str_starts_with($msg, 'GATEWAY_ERROR:')) {
                return ['status' => 502, 'body' => ['success' => false, 'error' => substr($msg, 14)]];
            }
            $this->logger->error('payment_initiate_failed', ['error' => $msg]);
            return [
                'status' => 500,
                'body' => ['success' => false, 'error' => 'Unable to start online payment right now.'],
            ];
        }
    }

    /**
     * POST /api/payments/webhook/safepay
     * Verifies raw request signature + timestamp, checks idempotency, queries Safepay Reporter API,
     * and atomically updates paymentStatus / stock / coupon usage.
     */
    public function handleWebhook(string $rawBody, array $headers = []): array
    {
        $normalizedHeaders = [];
        foreach ($headers as $k => $v) {
            $normalizedHeaders[strtolower((string) $k)] = is_string($v) ? $v : '';
        }

        $sigHeader = $normalizedHeaders['x-sfpy-signature']
            ?? (string) ($_SERVER['HTTP_X_SFPY_SIGNATURE'] ?? '');
        $tsHeader = $normalizedHeaders['x-sfpy-timestamp']
            ?? (string) ($_SERVER['HTTP_X_SFPY_TIMESTAMP'] ?? '');
        $eventHeader = $normalizedHeaders['x-sfpy-event-id']
            ?? (string) ($_SERVER['HTTP_X_SFPY_EVENT_ID'] ?? '');
        $eventTypeHeader = $normalizedHeaders['x-sfpy-event-type']
            ?? (string) ($_SERVER['HTTP_X_SFPY_EVENT_TYPE'] ?? '');

        $sigCheck = $this->safepay->verifyWebhookSignature($rawBody, $sigHeader, $tsHeader);
        if (!$sigCheck['valid']) {
            $this->logger->warning('safepay_webhook_rejected', ['reason' => $sigCheck['reason']]);
            return [
                'status' => 401,
                'body' => ['success' => false, 'error' => $sigCheck['reason']],
            ];
        }

        $payload = json_decode($rawBody, true);
        if (!is_array($payload)) {
            return ['status' => 400, 'body' => ['success' => false, 'error' => 'Malformed webhook JSON payload.']];
        }

        $eventType = SafepayService::firstNonEmptyString(
            $eventTypeHeader,
            $payload['webhook_event_type'] ?? null,
            $payload['event_type'] ?? null,
            $payload['type'] ?? null
        );

        $subject = is_array($payload['subject'] ?? null) ? $payload['subject'] : [];
        $subjectPayment = is_array($subject['payment'] ?? null) ? $subject['payment'] : [];
        $eventData = is_array($payload['data'] ?? null) ? $payload['data'] : [];
        $notification = is_array($eventData['notification'] ?? null) ? $eventData['notification'] : [];

        $trackerToken = RequestValidator::cleanString(SafepayService::firstNonEmptyString(
            $subjectPayment['tracker'] ?? null,
            $subjectPayment['token'] ?? null,
            $subject['tracker'] ?? null,
            $subject['token'] ?? null,
            $eventData['tracker'] ?? null,
            $notification['tracker'] ?? null,
            $eventData['token'] ?? null,
            $payload['tracker'] ?? null,
            $payload['token'] ?? null
        ), 128);

        $orderNumber = RequestValidator::cleanString(SafepayService::firstNonEmptyString(
            $subjectPayment['metadata']['order_id'] ?? null,
            $subject['metadata']['order_id'] ?? null,
            $eventData['metadata']['order_id'] ?? null,
            $notification['metadata']['order_id'] ?? null,
            $eventData['order_id'] ?? null,
            $subjectPayment['order_id'] ?? null,
            $subject['order_id'] ?? null,
            $payload['order_id'] ?? null
        ), 40);

        $eventIdCandidate = SafepayService::firstNonEmptyString(
            $eventHeader,
            $payload['identifier'] ?? null,
            $payload['event_id'] ?? null,
            $payload['id'] ?? null
        );
        $eventIdRaw = RequestValidator::cleanString(
            $eventIdCandidate !== '' ? $eventIdCandidate : hash('sha256', $rawBody),
            128
        );
        $eventId = RequestValidator::isValidDocId($eventIdRaw) ? $eventIdRaw : hash('sha256', $eventIdRaw);

        // Idempotent replay fast-path
        $existingEvent = $this->firestore->getDocument('payment_events', $eventId);
        if (is_array($existingEvent)) {
            return [
                'status' => 200,
                'body' => [
                    'success' => true,
                    'received' => true,
                    'idempotentReplay' => true,
                    'paymentStatus' => (string) ($existingEvent['status'] ?? 'Processed'),
                ],
            ];
        }

        // Resolve order record
        $order = null;
        if ($trackerToken !== '') {
            $matches = $this->firestore->runQuery('orders', ['gatewayTrackerToken' => $trackerToken], null, 'DESCENDING', 1);
            $order = $matches[0] ?? null;
        }
        if ($order === null && $orderNumber !== '') {
            $matches = $this->firestore->runQuery('orders', ['orderNumber' => $orderNumber], null, 'DESCENDING', 1);
            $order = $matches[0] ?? null;
        }
        if (!is_array($order) || empty($order['id'])) {
            $this->logger->warning('safepay_webhook_order_missing', [
                'tracker' => $trackerToken,
                'orderNumber' => $orderNumber,
            ]);
            return ['status' => 404, 'body' => ['success' => false, 'error' => 'Referenced order not found.']];
        }

        $lookupTracker = $trackerToken !== '' ? $trackerToken : (string) ($order['gatewayTrackerToken'] ?? '');
        if ($lookupTracker === '') {
            return ['status' => 400, 'body' => ['success' => false, 'error' => 'Missing tracker token for gateway verification.']];
        }

        // Authoritative defense-in-depth verification via Safepay Reporter API v1
        $reporterData = $this->safepay->fetchTrackerStatus($lookupTracker);
        $evaluation = $this->safepay->evaluateGatewayTrackerPayload($reporterData, $order, $eventType);

        $outcome = $this->applyVerifiedGatewayOutcome((string) $order['id'], $evaluation, $eventId, $lookupTracker, $eventType);

        return [
            'status' => 200,
            'body' => [
                'success' => true,
                'received' => true,
                'orderNumber' => (string) ($outcome['orderNumber'] ?? ''),
                'paymentStatus' => (string) ($outcome['paymentStatus'] ?? 'Pending'),
                'orderStatus' => (string) ($outcome['orderStatus'] ?? 'Pending'),
            ],
        ];
    }

    /**
     * GET /api/payments/status?orderNumber=...&trackingToken=...
     * Requires cryptographic trackingToken matching trackingTokenHash.
     * Actively queries Safepay Reporter API when order is still Pending so customer return screens
     * converge reliably even if webhooks are delayed.
     */
    public function getStatus(array $query): array
    {
        $this->rateLimit->enforce('payments_status', 40, 600);

        $orderNumber = strtoupper(RequestValidator::cleanString($query['orderNumber'] ?? ($query['ref'] ?? ''), 32));
        $token = RequestValidator::cleanString($query['trackingToken'] ?? ($query['token'] ?? ''), 128);

        if ($orderNumber === '' || $token === '') {
            return ['status' => 422, 'body' => ['success' => false, 'error' => 'orderNumber and trackingToken are required.']];
        }

        $matches = $this->firestore->runQuery('orders', ['orderNumber' => $orderNumber], null, 'DESCENDING', 1);
        if (empty($matches)) {
            return ['status' => 404, 'body' => ['success' => false, 'error' => 'Order not found.']];
        }

        $order = $matches[0];
        if (
            empty($order['trackingTokenHash'])
            || !hash_equals((string) $order['trackingTokenHash'], hash('sha256', $token))
        ) {
            return ['status' => 404, 'body' => ['success' => false, 'error' => 'Order not found.']];
        }

        if (
            ($order['paymentMethod'] ?? '') === 'Safepay'
            && ($order['paymentStatus'] ?? 'Pending') === 'Pending'
            && !empty($order['gatewayTrackerToken'])
            && $this->safepay->isConfigured()
        ) {
            try {
                $tracker = (string) $order['gatewayTrackerToken'];
                $reporterData = $this->safepay->fetchTrackerStatus($tracker);
                $evaluation = $this->safepay->evaluateGatewayTrackerPayload($reporterData, $order);
                if (($evaluation['status'] ?? 'Pending') !== 'Pending') {
                    $order = $this->applyVerifiedGatewayOutcome((string) $order['id'], $evaluation, null, $tracker);
                }
            } catch (\Throwable $e) {
                $this->logger->warning('safepay_status_inquiry_skipped', [
                    'orderNumber' => $orderNumber,
                    'reason' => $e->getMessage(),
                ]);
            }
        }

        return [
            'status' => 200,
            'body' => [
                'success' => true,
                'order' => $this->orders->sanitizeOrderForCustomer($order),
            ],
        ];
    }

    private function applyVerifiedGatewayOutcome(
        string $orderId,
        array $evaluation,
        ?string $eventId,
        string $trackerToken,
        string $eventType = ''
    ): array {
        return $this->firestore->runTransaction(function (string $tx) use ($orderId, $evaluation, $eventId, $trackerToken, $eventType) {
            if ($eventId !== null) {
                $existingEvent = $this->firestore->getDocument('payment_events', $eventId, $tx);
                if (is_array($existingEvent)) {
                    $existingOrder = $this->firestore->getDocument('orders', $orderId, $tx) ?? [];
                    return ['writes' => [], 'result' => $existingOrder];
                }
            }

            $order = $this->firestore->getDocument('orders', $orderId, $tx);
            if (!is_array($order)) {
                throw new RuntimeException('NOT_FOUND:Order not found.');
            }

            $targetPaymentStatus = (string) ($evaluation['status'] ?? 'Pending');
            $gatewayRef = (string) ($evaluation['gatewayRef'] ?? '');
            $mismatchReason = $evaluation['mismatchReason'] ?? null;
            $nowIso = gmdate('c');

            $notes = is_array($order['internalNotes'] ?? null) ? $order['internalNotes'] : [];
            if (is_string($mismatchReason) && $mismatchReason !== '') {
                $notes[] = '[' . gmdate('Y-m-d') . '] Gateway verification flagged: ' . $mismatchReason;
                $this->logger->error('safepay_verification_mismatch', [
                    'orderNumber' => $order['orderNumber'] ?? $orderId,
                    'reason' => $mismatchReason,
                ]);
            }

            $writes = [];
            $patchFields = [];
            $alreadyProcessed = (bool) ($order['paymentProcessed'] ?? false);

            $stockDeducted = array_key_exists('stockDeducted', $order)
                ? (bool) $order['stockDeducted']
                : ((bool) ($order['paymentProcessed'] ?? false) && empty($order['fulfillmentReviewRequired']));
            $stockRestored = (bool) ($order['stockRestored'] ?? false);
            $currentOrderStatus = (string) ($order['orderStatus'] ?? 'Pending');

            if ($targetPaymentStatus === 'Paid') {
                if (!$alreadyProcessed) {
                    $deduction = $this->orders->buildFulfillmentDeductionWrites($order, $tx);
                    if ($deduction['stockInsufficient']) {
                        $notes[] = '[' . gmdate('Y-m-d') . '] ' . $deduction['shortageNote'];
                        $patchFields = [
                            'paymentStatus' => 'Paid',
                            'orderStatus' => 'Pending',
                            'paymentProcessed' => true,
                            'stockDeducted' => false,
                            'fulfillmentReviewRequired' => true,
                            'paidAt' => $nowIso,
                            'gatewayTransactionRef' => $gatewayRef,
                            'paymentReference' => $gatewayRef,
                            'internalNotes' => $notes,
                        ];
                    } else {
                        $writes = array_merge($writes, $deduction['writes']);
                        $patchFields = [
                            'paymentStatus' => 'Paid',
                            'orderStatus' => 'Confirmed',
                            'paymentProcessed' => true,
                            'stockDeducted' => true,
                            'fulfillmentReviewRequired' => false,
                            'paidAt' => $nowIso,
                            'gatewayTransactionRef' => $gatewayRef,
                            'paymentReference' => $gatewayRef,
                            'internalNotes' => $notes,
                        ];
                    }
                }
            } elseif (in_array($targetPaymentStatus, ['Failed', 'Cancelled', 'Expired'], true)) {
                if (!$alreadyProcessed && ($order['paymentStatus'] ?? 'Pending') === 'Pending') {
                    $notes[] = '[' . gmdate('Y-m-d') . '] Online payment closed with state: ' . $targetPaymentStatus;
                    $patchFields = [
                        'paymentStatus' => $targetPaymentStatus,
                        'orderStatus' => 'Cancelled',
                        'paymentProcessed' => false,
                        'stockDeducted' => false,
                        'gatewayTransactionRef' => $gatewayRef,
                        'internalNotes' => $notes,
                    ];
                }
            } elseif ($targetPaymentStatus === 'Refunded') {
                $patchFields = [
                    'paymentStatus' => 'Refunded',
                    'gatewayTransactionRef' => $gatewayRef !== '' ? $gatewayRef : (string) ($order['gatewayTransactionRef'] ?? ''),
                ];
                if ($stockDeducted && !$stockRestored && in_array($currentOrderStatus, ['Pending', 'Confirmed', 'Processing', 'Packed'], true)) {
                    $restoreWrites = $this->orders->buildStockRestoreWrites($order, $tx);
                    $writes = array_merge($writes, $restoreWrites);
                    $patchFields['stockRestored'] = true;
                    $patchFields['orderStatus'] = 'Cancelled';
                    $notes[] = '[' . gmdate('Y-m-d') . '] Gateway event reported Refunded (pre-shipment); inventory restored atomically.';
                } elseif (in_array($currentOrderStatus, ['Shipped', 'Delivered'], true)) {
                    $notes[] = '[' . gmdate('Y-m-d') . '] Gateway event reported Refunded (post-shipment); manual return inspection required before restocking.';
                } else {
                    $notes[] = '[' . gmdate('Y-m-d') . '] Gateway event reported status: Refunded';
                }
                $patchFields['internalNotes'] = $notes;
            } elseif ($targetPaymentStatus === 'Disputed') {
                $notes[] = '[' . gmdate('Y-m-d') . '] Gateway event reported status: Disputed';
                $patchFields = [
                    'paymentStatus' => 'Disputed',
                    'gatewayTransactionRef' => $gatewayRef !== '' ? $gatewayRef : (string) ($order['gatewayTransactionRef'] ?? ''),
                    'internalNotes' => $notes,
                ];
            }

            if (!empty($patchFields)) {
                $writes[] = $this->firestore->buildUpdateWithPrecondition(
                    'orders',
                    $orderId,
                    $patchFields,
                    (string) ($order['_updateTime'] ?? ''),
                    array_keys($patchFields)
                );
            }

            if ($eventId !== null) {
                $writes[] = $this->firestore->buildCreateWrite('payment_events', $eventId, [
                    'eventId' => $eventId,
                    'eventType' => $eventType,
                    'provider' => 'safepay',
                    'orderId' => $orderId,
                    'orderNumber' => (string) ($order['orderNumber'] ?? ''),
                    'trackerToken' => $trackerToken,
                    'status' => $targetPaymentStatus,
                    'processedAt' => $nowIso,
                ]);
            }

            return [
                'writes' => $writes,
                'result' => array_merge($order, $patchFields),
            ];
        });
    }
}
