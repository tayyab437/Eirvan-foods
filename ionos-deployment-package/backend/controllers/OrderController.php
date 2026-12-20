<?php
declare(strict_types=1);

namespace Eirvan\Controllers;

use Eirvan\Middleware\AuthMiddleware;
use Eirvan\Middleware\RateLimitMiddleware;
use Eirvan\Services\FirestoreService;
use Eirvan\Services\LoggerService;
use Eirvan\Validators\RequestValidator;
use RuntimeException;

/**
 * Authoritative Server-Side Order Creation, Listing, Status Transitions & Atomic Inventory Control.
 */
final class OrderController
{
    private const ALLOWED_STATUSES = [
        'Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Returned',
    ];

    private const ALLOWED_TRANSITIONS = [
        'Pending' => ['Confirmed', 'Processing', 'Packed', 'Shipped', 'Cancelled'],
        'Confirmed' => ['Processing', 'Packed', 'Shipped', 'Cancelled'],
        'Processing' => ['Packed', 'Shipped', 'Cancelled'],
        'Packed' => ['Shipped', 'Cancelled'],
        'Shipped' => ['Delivered', 'Returned', 'Cancelled'],
        'Delivered' => ['Returned'],
        'Cancelled' => [],
        'Returned' => [],
    ];

    public function __construct(
        private FirestoreService $firestore,
        private AuthMiddleware $auth,
        private RateLimitMiddleware $rateLimit,
        private LoggerService $logger
    ) {}

    public function create(array $input): array
    {
        $this->rateLimit->enforce('orders_create', 15, 600);

        $errors = RequestValidator::validateOrderPayload($input);
        if (!empty($errors)) {
            return ['status' => 422, 'body' => ['success' => false, 'error' => implode(' ', $errors)]];
        }

        $paymentMethod = (string) $input['paymentMethod'];
        if ($paymentMethod === 'Safepay') {
            return [
                'status' => 422,
                'body' => [
                    'success' => false,
                    'error' => 'Safepay orders must be initiated via POST /api/payments/initiate.',
                ],
            ];
        }

        $idempotencyKey = RequestValidator::cleanString($input['idempotencyKey'], 128);
        $couponCode = strtoupper(preg_replace('/[^A-Z0-9_\-]/', '', trim((string) ($input['couponCode'] ?? ''))) ?? '');
        $bankRef = RequestValidator::cleanString($input['bankReference'] ?? '', 120);
        $requestHash = $this->computeOrderFingerprint($input, $couponCode);

        // Fast-path idempotency check before opening a write transaction
        $existingIdem = $this->firestore->getDocument('order_idempotency', $idempotencyKey);
        if (is_array($existingIdem) && !empty($existingIdem['orderId'])) {
            $storedHash = (string) ($existingIdem['requestHash'] ?? '');
            if ($storedHash !== '' && !hash_equals($storedHash, $requestHash)) {
                return [
                    'status' => 409,
                    'body' => [
                        'success' => false,
                        'error' => 'Idempotency key was already used for a different order payload. Please refresh and submit again.',
                    ],
                ];
            }
            $existingOrder = $this->firestore->getDocument('orders', (string) $existingIdem['orderId']);
            if (is_array($existingOrder)) {
                return [
                    'status' => 200,
                    'body' => [
                        'success' => true,
                        'idempotentReplay' => true,
                        'order' => $this->sanitizeOrderForCustomer($existingOrder),
                    ],
                ];
            }
        }

        try {
            $result = $this->firestore->runTransaction(function (string $tx) use ($input, $idempotencyKey, $requestHash) {
                $idemTxDoc = $this->firestore->getDocument('order_idempotency', $idempotencyKey, $tx);
                if (is_array($idemTxDoc) && !empty($idemTxDoc['orderId'])) {
                    $storedTxHash = (string) ($idemTxDoc['requestHash'] ?? '');
                    if ($storedTxHash !== '' && !hash_equals($storedTxHash, $requestHash)) {
                        throw new RuntimeException('CONFLICT:Idempotency key was already used for a different order payload. Please refresh and submit again.');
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

                $plan = $this->prepareOrderTransactionPlan($input, $tx, true, []);
                return [
                    'writes' => $plan['writes'],
                    'result' => [
                        'replay' => false,
                        'order' => $plan['order'],
                        'trackingToken' => $plan['trackingToken'],
                    ],
                ];
            });

            $this->logger->info('order_created', [
                'orderId' => $result['order']['id'] ?? null,
                'orderNumber' => $result['order']['orderNumber'] ?? null,
                'paymentMethod' => $paymentMethod,
                'totalAmount' => $result['order']['totalAmount'] ?? 0,
            ]);

            $payload = [
                'success' => true,
                'order' => $this->sanitizeOrderForCustomer($result['order']),
            ];
            if (!empty($result['trackingToken'])) {
                $payload['trackingToken'] = $result['trackingToken'];
            }

            return [
                'status' => !empty($result['replay']) ? 200 : 201,
                'body' => $payload,
            ];
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            if (str_starts_with($msg, 'VALIDATION:')) {
                return ['status' => 400, 'body' => ['success' => false, 'error' => substr($msg, 11)]];
            }
            if (str_starts_with($msg, 'STOCK:')) {
                return ['status' => 409, 'body' => ['success' => false, 'error' => substr($msg, 6)]];
            }
            if (str_starts_with($msg, 'CONFLICT:')) {
                return ['status' => 409, 'body' => ['success' => false, 'error' => substr($msg, 9)]];
            }
            if ($msg === 'TRANSACTION_CONFLICT') {
                return ['status' => 409, 'body' => ['success' => false, 'error' => 'Inventory changed while placing your order. Please try again.']];
            }
            $this->logger->error('order_create_failed', ['error' => $msg]);
            return [
                'status' => 500,
                'body' => ['success' => false, 'error' => 'Unable to process your order right now. Please try again.'],
            ];
        }
    }

    /**
     * Authoritative transaction planner shared between standard orders (immediate stock deduction)
     * and Safepay online payment initiation (stock validated live, deduction deferred until verified payment).
     *
     * @return array{writes: array, order: array, trackingToken: string}
     */
    public function prepareOrderTransactionPlan(
        array $input,
        string $tx,
        bool $deductStock = true,
        array $orderOverrides = []
    ): array {
        $idempotencyKey = RequestValidator::cleanString($input['idempotencyKey'], 128);
        $couponCode = strtoupper(preg_replace('/[^A-Z0-9_\-]/', '', trim((string) ($input['couponCode'] ?? ''))) ?? '');
        $paymentMethod = (string) $input['paymentMethod'];
        $bankRef = RequestValidator::cleanString($input['bankReference'] ?? '', 120);
        $requestHash = $this->computeOrderFingerprint($input, $couponCode);

        // 1. Load trusted public storefront settings (with non-destructive fallback to legacy settings/main)
        $settings = $this->firestore->getDocument('public_settings', 'main', $tx)
            ?? $this->firestore->getDocument('settings', 'main', $tx)
            ?? [
                'freeShippingThreshold' => 3500,
                'standardShippingRate' => 250,
                'codEnabled' => true,
                'onlinePaymentEnabled' => false,
            ];

        if ($paymentMethod === 'COD' && isset($settings['codEnabled']) && $settings['codEnabled'] === false) {
            throw new RuntimeException('VALIDATION:Cash on Delivery is currently disabled.');
        }
        if ($paymentMethod === 'Safepay' && empty($settings['onlinePaymentEnabled'])) {
            throw new RuntimeException('VALIDATION:Online payment checkout is currently disabled.');
        }

        $writes = [];
        $verifiedItems = [];
        $subtotal = 0;

        // Caches read inside transaction so multi-line items share atomic stock state
        $productCache = [];
        $boxCache = [];
        $ingredientCache = [];
        $customBoxUsage = [];
        $customIngredientUsage = [];

        foreach ((array) $input['items'] as $rawItem) {
            if (!is_array($rawItem)) {
                throw new RuntimeException('VALIDATION:Malformed cart item.');
            }

            $qty = (int) ($rawItem['quantity'] ?? 0);
            if ($qty < 1 || $qty > 100) {
                throw new RuntimeException('VALIDATION:Item quantity must be between 1 and 100.');
            }

            $customBuild = $rawItem['customBuild'] ?? null;

            if (is_array($customBuild) && !empty($customBuild['kind'])) {
                $computed = $this->verifyCustomBuildItem(
                    $rawItem,
                    $customBuild,
                    $qty,
                    $tx,
                    $boxCache,
                    $ingredientCache,
                    $customBoxUsage,
                    $customIngredientUsage,
                    $deductStock
                );
                $verifiedItems[] = $computed['orderItem'];
                $subtotal += $computed['lineSubtotal'];
                continue;
            }

            // Standard catalog product
            $productId = RequestValidator::cleanString($rawItem['productId'] ?? '', 128);
            $variantId = RequestValidator::cleanString($rawItem['variantId'] ?? '', 128);
            if (!RequestValidator::isValidDocId($productId) || $variantId === '') {
                throw new RuntimeException('VALIDATION:Invalid product reference in cart.');
            }

            if (!isset($productCache[$productId])) {
                $prod = $this->firestore->getDocument('products', $productId, $tx);
                if (!is_array($prod)) {
                    throw new RuntimeException('VALIDATION:One or more selected products are no longer available.');
                }
                $productCache[$productId] = $prod;
            }

            $prod = &$productCache[$productId];
            $matchedIndex = null;
            foreach ((array) ($prod['variants'] ?? []) as $idx => $variant) {
                if (is_array($variant) && (string) ($variant['id'] ?? '') === $variantId) {
                    $matchedIndex = $idx;
                    break;
                }
            }

            if ($matchedIndex === null) {
                throw new RuntimeException('VALIDATION:Selected pack weight is unavailable for ' . ($prod['name'] ?? 'product') . '.');
            }

            $variant = $prod['variants'][$matchedIndex];
            $currentStock = (int) ($variant['stock'] ?? 0);
            if ($currentStock < $qty) {
                throw new RuntimeException(sprintf(
                    'STOCK:Insufficient stock for %s (%s). Available: %d.',
                    (string) ($prod['name'] ?? 'item'),
                    (string) ($variant['weight'] ?? ''),
                    $currentStock
                ));
            }

            $unitPrice = (int) round((float) (!empty($variant['salePrice']) ? $variant['salePrice'] : $variant['price']));
            if ($unitPrice <= 0) {
                throw new RuntimeException('VALIDATION:Invalid product pricing configuration.');
            }

            // Track live remaining balance in local transaction cache; persist only when $deductStock === true
            $prod['variants'][$matchedIndex]['stock'] = $currentStock - $qty;
            $anyInStock = false;
            foreach ($prod['variants'] as $vCheck) {
                if ((int) ($vCheck['stock'] ?? 0) > 0) {
                    $anyInStock = true;
                    break;
                }
            }
            $prod['inStock'] = $anyInStock;
            if ($deductStock) {
                $prod['_dirty'] = true;
            }

            $lineSubtotal = $unitPrice * $qty;
            $subtotal += $lineSubtotal;

            $verifiedItems[] = [
                'productId' => $productId,
                'productName' => (string) ($prod['name'] ?? ''),
                'variantId' => $variantId,
                'variantWeight' => (string) ($variant['weight'] ?? ''),
                'sku' => (string) ($variant['sku'] ?? ''),
                'price' => $unitPrice,
                'quantity' => $qty,
                'subtotal' => $lineSubtotal,
                'imageUrl' => (string) ($prod['imageUrl'] ?? ''),
            ];
        }
        unset($prod);

        if ($deductStock) {
            foreach ($productCache as $pid => $prodDoc) {
                if (!empty($prodDoc['_dirty'])) {
                    $expectedUpdateTime = (string) ($prodDoc['_updateTime'] ?? '');
                    $cleanProd = $prodDoc;
                    unset($cleanProd['_docId'], $cleanProd['_updateTime'], $cleanProd['_dirty']);
                    $writes[] = $this->firestore->buildUpdateWithPrecondition(
                        'products',
                        (string) $pid,
                        [
                            'variants' => $cleanProd['variants'],
                            'inStock' => $cleanProd['inStock'],
                        ],
                        $expectedUpdateTime,
                        ['variants', 'inStock']
                    );
                }
            }

            foreach ($boxCache as $bid => $boxDoc) {
                if (!empty($boxDoc['_dirty'])) {
                    $writes[] = $this->firestore->buildUpdateWithPrecondition(
                        'shahi_boxes',
                        (string) $bid,
                        [
                            'stock' => (int) ($boxDoc['stock'] ?? 0),
                            'inStock' => (bool) ($boxDoc['inStock'] ?? false),
                        ],
                        (string) ($boxDoc['_updateTime'] ?? ''),
                        ['stock', 'inStock']
                    );
                }
            }

            foreach ($ingredientCache as $iid => $ingDoc) {
                if (!empty($ingDoc['_dirty'])) {
                    $writes[] = $this->firestore->buildUpdateWithPrecondition(
                        'shahi_ingredients',
                        (string) $iid,
                        [
                            'stockGrams' => (int) ($ingDoc['stockGrams'] ?? 0),
                            'inStock' => (bool) ($ingDoc['inStock'] ?? false),
                        ],
                        (string) ($ingDoc['_updateTime'] ?? ''),
                        ['stockGrams', 'inStock']
                    );
                }
            }
        }

        // 2. Validate & optionally increment coupon usageCount atomically
        $discountAmount = 0;
        $appliedCouponCode = null;

        if ($couponCode !== '') {
            if (!RequestValidator::isValidDocId($couponCode)) {
                throw new RuntimeException('VALIDATION:Invalid coupon code format.');
            }
            $coupon = $this->firestore->getDocument('coupons', $couponCode, $tx);
            if (!is_array($coupon) || empty($coupon['isActive'])) {
                throw new RuntimeException('VALIDATION:Coupon code is invalid or inactive.');
            }
            if (!empty($coupon['expiryDate']) && $this->isCouponExpired((string) $coupon['expiryDate'])) {
                throw new RuntimeException('VALIDATION:This coupon code has expired.');
            }
            $usageLimit = isset($coupon['usageLimit']) ? (int) $coupon['usageLimit'] : 0;
            $usageCount = max(0, (int) ($coupon['usageCount'] ?? 0));
            if ($usageLimit > 0 && $usageCount >= $usageLimit) {
                throw new RuntimeException('VALIDATION:This coupon code has reached its redemption limit.');
            }

            $minAmount = (float) ($coupon['minOrderAmount'] ?? 0);
            if ($subtotal < $minAmount) {
                throw new RuntimeException(sprintf(
                    'VALIDATION:Coupon %s requires a minimum order of Rs. %s.',
                    $couponCode,
                    number_format($minAmount)
                ));
            }

            $discountVal = (float) ($coupon['discountValue'] ?? 0);
            if (($coupon['discountType'] ?? '') === 'percentage') {
                $pct = max(0.0, min(100.0, $discountVal));
                $discountAmount = (int) min($subtotal, round(($subtotal * $pct) / 100));
            } else {
                $discountAmount = (int) max(0, min($subtotal, round($discountVal)));
            }
            $appliedCouponCode = (string) ($coupon['code'] ?? $couponCode);

            if ($deductStock) {
                $couponUpdateTime = (string) ($coupon['_updateTime'] ?? '');
                if ($couponUpdateTime !== '') {
                    $writes[] = $this->firestore->buildUpdateWithPrecondition(
                        'coupons',
                        $couponCode,
                        ['usageCount' => $usageCount + 1],
                        $couponUpdateTime,
                        ['usageCount']
                    );
                } else {
                    $writes[] = $this->firestore->buildIncrementWrite('coupons', $couponCode, 'usageCount', 1, true);
                }
            }
        }

        // 3. Calculate shipping & total on server
        $freeThreshold = (float) ($settings['freeShippingThreshold'] ?? 3500);
        $stdRate = (int) round((float) ($settings['standardShippingRate'] ?? 250));
        $shippingFee = ($subtotal === 0 || $subtotal >= $freeThreshold) ? 0 : $stdRate;
        $totalAmount = max(0, $subtotal + $shippingFee - $discountAmount);

        // 4. Mint order record + cryptographically random trackingToken
        $orderId = 'ord-' . gmdate('YmdHis') . '-' . bin2hex(random_bytes(3));
        $orderNumber = 'ZDS-' . gmdate('Y') . '-' . strtoupper(bin2hex(random_bytes(3)));
        $trackingToken = bin2hex(random_bytes(16));
        $trackingTokenHash = hash('sha256', $trackingToken);
        $trackingNumber = 'PK-' . random_int(100000000, 999999999);
        $createdAt = (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.u\Z');

        $internalNotes = [];
        if ($bankRef !== '') {
            $internalNotes[] = 'Bank Reference: ' . $bankRef;
        }

        $orderDoc = array_merge([
            'id' => $orderId,
            'orderNumber' => $orderNumber,
            'createdAt' => $createdAt,
            'customerName' => RequestValidator::cleanString($input['customerName'], 100),
            'customerPhone' => RequestValidator::cleanString($input['customerPhone'], 30),
            'normalizedPhone' => RequestValidator::normalizePhone((string) $input['customerPhone']),
            'customerEmail' => RequestValidator::cleanString($input['customerEmail'] ?? '', 100),
            'city' => RequestValidator::cleanString($input['city'], 50),
            'province' => RequestValidator::cleanString($input['province'], 50),
            'address' => RequestValidator::cleanString($input['address'], 300),
            'specialInstructions' => RequestValidator::cleanString($input['specialInstructions'] ?? '', 500),
            'items' => $verifiedItems,
            'subtotal' => $subtotal,
            'shippingFee' => $shippingFee,
            'discountAmount' => $discountAmount,
            'couponCode' => $appliedCouponCode ?? '',
            'totalAmount' => $totalAmount,
            'paymentMethod' => $paymentMethod,
            'paymentReference' => $bankRef,
            'paymentStatus' => 'Pending',
            'orderStatus' => 'Pending',
            'courier' => 'TCS Express Pakistan',
            'trackingNumber' => $trackingNumber,
            'trackingTokenHash' => $trackingTokenHash,
            'idempotencyKey' => $idempotencyKey,
            'stockDeducted' => $deductStock,
            'stockRestored' => false,
            'paymentProcessed' => $deductStock,
            'customStockUsage' => [
                'boxes' => empty($customBoxUsage) ? new \stdClass() : $customBoxUsage,
                'ingredients' => empty($customIngredientUsage) ? new \stdClass() : $customIngredientUsage,
            ],
            'internalNotes' => $internalNotes,
        ], $orderOverrides);

        $writes[] = $this->firestore->buildCreateWrite('orders', $orderId, $orderDoc);
        $writes[] = $this->firestore->buildCreateWrite('order_idempotency', $idempotencyKey, [
            'orderId' => $orderId,
            'orderNumber' => $orderNumber,
            'requestHash' => $requestHash,
            'createdAt' => $createdAt,
        ]);

        return [
            'writes' => $writes,
            'order' => $orderDoc,
            'trackingToken' => $trackingToken,
        ];
    }

    /**
     * Executes atomic stock & coupon deduction inside an active Firestore transaction
     * once a deferred online payment (Safepay) is authoritatively verified as Paid.
     *
     * @return array{writes: array, stockInsufficient: bool, shortageNote: string}
     */
    public function buildFulfillmentDeductionWrites(array $order, string $tx): array
    {
        $writes = [];
        $productCache = [];

        foreach ((array) ($order['items'] ?? []) as $item) {
            if (!is_array($item)) {
                continue;
            }
            $pid = (string) ($item['productId'] ?? '');
            $vid = (string) ($item['variantId'] ?? '');
            $qty = (int) ($item['quantity'] ?? 0);
            if ($pid === '' || $vid === '' || $qty <= 0 || str_starts_with($pid, 'custom-')) {
                continue;
            }
            if (!isset($productCache[$pid])) {
                $p = $this->firestore->getDocument('products', $pid, $tx);
                if (!is_array($p)) {
                    return [
                        'writes' => [],
                        'stockInsufficient' => true,
                        'shortageNote' => "Product {$pid} unavailable after gateway payment.",
                    ];
                }
                $productCache[$pid] = $p;
            }

            $matchedIdx = null;
            foreach ((array) ($productCache[$pid]['variants'] ?? []) as $idx => $v) {
                if (is_array($v) && (string) ($v['id'] ?? '') === $vid) {
                    $matchedIdx = $idx;
                    break;
                }
            }
            if ($matchedIdx === null) {
                return [
                    'writes' => [],
                    'stockInsufficient' => true,
                    'shortageNote' => "Variant {$vid} missing after gateway payment.",
                ];
            }

            $currentStock = (int) ($productCache[$pid]['variants'][$matchedIdx]['stock'] ?? 0);
            if ($currentStock < $qty) {
                return [
                    'writes' => [],
                    'stockInsufficient' => true,
                    'shortageNote' => sprintf(
                        'Insufficient stock for %s (%s) after Safepay completion: needed %d, remaining %d.',
                        (string) ($item['productName'] ?? $pid),
                        (string) ($item['variantWeight'] ?? ''),
                        $qty,
                        $currentStock
                    ),
                ];
            }

            $productCache[$pid]['variants'][$matchedIdx]['stock'] = $currentStock - $qty;
            $anyInStock = false;
            foreach ($productCache[$pid]['variants'] as $vCheck) {
                if ((int) ($vCheck['stock'] ?? 0) > 0) {
                    $anyInStock = true;
                    break;
                }
            }
            $productCache[$pid]['inStock'] = $anyInStock;
            $productCache[$pid]['_dirty'] = true;
        }

        foreach ($productCache as $pid => $prodDoc) {
            if (!empty($prodDoc['_dirty'])) {
                $writes[] = $this->firestore->buildUpdateWithPrecondition(
                    'products',
                    (string) $pid,
                    [
                        'variants' => $prodDoc['variants'],
                        'inStock' => (bool) ($prodDoc['inStock'] ?? false),
                    ],
                    (string) ($prodDoc['_updateTime'] ?? ''),
                    ['variants', 'inStock']
                );
            }
        }

        $customUsage = is_array($order['customStockUsage'] ?? null) ? $order['customStockUsage'] : [];
        foreach ((array) ($customUsage['boxes'] ?? []) as $boxId => $usedQty) {
            $usedQtyInt = (int) $usedQty;
            if ($usedQtyInt <= 0 || !RequestValidator::isValidDocId((string) $boxId)) {
                continue;
            }
            $boxDoc = $this->firestore->getDocument('shahi_boxes', (string) $boxId, $tx);
            if (is_array($boxDoc) && $this->resolveInventoryPolicy($boxDoc, 'stock') === 'tracked') {
                $current = (int) ($boxDoc['stock'] ?? 0);
                if ($current < $usedQtyInt) {
                    return [
                        'writes' => [],
                        'stockInsufficient' => true,
                        'shortageNote' => "Gift box {$boxId} stock depleted after gateway payment.",
                    ];
                }
                $newStock = $current - $usedQtyInt;
                $writes[] = $this->firestore->buildUpdateWithPrecondition(
                    'shahi_boxes',
                    (string) $boxId,
                    [
                        'stock' => $newStock,
                        'inStock' => $newStock > 0,
                    ],
                    (string) ($boxDoc['_updateTime'] ?? ''),
                    ['stock', 'inStock']
                );
            }
        }

        foreach ((array) ($customUsage['ingredients'] ?? []) as $ingId => $usedGrams) {
            $usedGramsInt = (int) $usedGrams;
            if ($usedGramsInt <= 0 || !RequestValidator::isValidDocId((string) $ingId)) {
                continue;
            }
            $ingDoc = $this->firestore->getDocument('shahi_ingredients', (string) $ingId, $tx);
            if (is_array($ingDoc) && $this->resolveInventoryPolicy($ingDoc, 'stockGrams') === 'tracked') {
                $current = (int) ($ingDoc['stockGrams'] ?? 0);
                if ($current < $usedGramsInt) {
                    return [
                        'writes' => [],
                        'stockInsufficient' => true,
                        'shortageNote' => "Ingredient {$ingId} stock depleted after gateway payment.",
                    ];
                }
                $newGrams = $current - $usedGramsInt;
                $writes[] = $this->firestore->buildUpdateWithPrecondition(
                    'shahi_ingredients',
                    (string) $ingId,
                    [
                        'stockGrams' => $newGrams,
                        'inStock' => $newGrams > 0,
                    ],
                    (string) ($ingDoc['_updateTime'] ?? ''),
                    ['stockGrams', 'inStock']
                );
            }
        }

        $couponCode = strtoupper(trim((string) ($order['couponCode'] ?? '')));
        if ($couponCode !== '' && RequestValidator::isValidDocId($couponCode)) {
            $coupon = $this->firestore->getDocument('coupons', $couponCode, $tx);
            if (is_array($coupon)) {
                $usageCount = max(0, (int) ($coupon['usageCount'] ?? 0));
                $couponUpdateTime = (string) ($coupon['_updateTime'] ?? '');
                if ($couponUpdateTime !== '') {
                    $writes[] = $this->firestore->buildUpdateWithPrecondition(
                        'coupons',
                        $couponCode,
                        ['usageCount' => $usageCount + 1],
                        $couponUpdateTime,
                        ['usageCount']
                    );
                } else {
                    $writes[] = $this->firestore->buildIncrementWrite('coupons', $couponCode, 'usageCount', 1, true);
                }
            }
        }

        return [
            'writes' => $writes,
            'stockInsufficient' => false,
            'shortageNote' => '',
        ];
    }

    public function listAdmin(array $query): array
    {
        $this->auth->requireAdmin();

        $limit = max(1, min(300, (int) ($query['limit'] ?? 150)));
        $statusFilter = RequestValidator::cleanString($query['status'] ?? '', 30);
        $pageToken = isset($query['pageToken']) ? trim((string) $query['pageToken']) : null;
        if ($pageToken === '') {
            $pageToken = null;
        }

        $where = [];
        if ($statusFilter !== '' && in_array($statusFilter, self::ALLOWED_STATUSES, true)) {
            $where['orderStatus'] = $statusFilter;
        }

        $res = $this->firestore->runQueryPaginated('orders', $where, 'createdAt', 'DESCENDING', $limit, $pageToken);
        $cleaned = array_map(fn(array $o): array => $this->sanitizeOrderForAdmin($o), $res['documents']);

        return [
            'status' => 200,
            'body' => [
                'success' => true,
                'orders' => $cleaned,
                'nextPageToken' => $res['nextPageToken'] ?? null,
                'hasMore' => (bool) ($res['hasMore'] ?? false),
            ],
        ];
    }

    public function updateStatus(string $orderId, array $input): array
    {
        $admin = $this->auth->requireAdmin();

        if (!RequestValidator::isValidDocId($orderId)) {
            return ['status' => 400, 'body' => ['success' => false, 'error' => 'Invalid order ID.']];
        }

        $newStatus = RequestValidator::cleanString($input['orderStatus'] ?? '', 30);
        if (!in_array($newStatus, self::ALLOWED_STATUSES, true)) {
            return ['status' => 422, 'body' => ['success' => false, 'error' => 'Invalid orderStatus value.']];
        }

        $adminNote = RequestValidator::cleanString($input['adminNote'] ?? '', 300);
        $trackingNumber = isset($input['trackingNumber']) ? RequestValidator::cleanString($input['trackingNumber'], 50) : null;
        $courier = isset($input['courier']) ? RequestValidator::cleanString($input['courier'], 50) : null;
        $explicitPaymentStatus = isset($input['paymentStatus']) ? RequestValidator::cleanString($input['paymentStatus'], 20) : null;

        try {
            $updatedOrder = $this->firestore->runTransaction(function (string $tx) use (
                $orderId,
                $newStatus,
                $adminNote,
                $trackingNumber,
                $courier,
                $explicitPaymentStatus
            ) {
                $order = $this->firestore->getDocument('orders', $orderId, $tx);
                if (!is_array($order)) {
                    throw new RuntimeException('NOT_FOUND:Order not found.');
                }

                $currentStatus = (string) ($order['orderStatus'] ?? 'Pending');
                $stockRestored = (bool) ($order['stockRestored'] ?? false);

                if ($currentStatus !== $newStatus) {
                    $allowedNext = self::ALLOWED_TRANSITIONS[$currentStatus] ?? [];
                    if (!in_array($newStatus, $allowedNext, true)) {
                        throw new RuntimeException("CONFLICT:Transition from {$currentStatus} to {$newStatus} is not allowed.");
                    }
                }

                if ($stockRestored && !in_array($newStatus, ['Cancelled', 'Returned'], true)) {
                    throw new RuntimeException('CONFLICT:Order stock has already been restored and cannot be moved back to an active status.');
                }

                $notes = is_array($order['internalNotes'] ?? null) ? $order['internalNotes'] : [];
                if ($adminNote !== '') {
                    $notes[] = '[' . gmdate('Y-m-d') . '] ' . $adminNote;
                }

                $paymentStatus = (string) ($order['paymentStatus'] ?? 'Pending');
                if ($explicitPaymentStatus !== null && in_array($explicitPaymentStatus, ['Pending', 'Paid', 'Failed', 'Cancelled', 'Expired', 'Refunded', 'Disputed'], true)) {
                    $paymentStatus = $explicitPaymentStatus;
                } elseif ($newStatus === 'Delivered' && ($order['paymentMethod'] ?? '') === 'COD') {
                    $paymentStatus = 'Paid';
                }

                $writes = [];

                $stockDeducted = array_key_exists('stockDeducted', $order)
                    ? (bool) $order['stockDeducted']
                    : ((($order['paymentMethod'] ?? '') !== 'Safepay')
                        || ((bool) ($order['paymentProcessed'] ?? false) && empty($order['fulfillmentReviewRequired'])));

                // Restore catalog variant stock & tracked custom box/ingredient inventory ONLY if stock was previously deducted
                if (in_array($newStatus, ['Cancelled', 'Returned'], true) && $stockDeducted && !$stockRestored) {
                    $writes = array_merge($writes, $this->buildStockRestoreWrites($order, $tx));
                    $stockRestored = true;
                }

                $patchFields = [
                    'orderStatus' => $newStatus,
                    'paymentStatus' => $paymentStatus,
                    'internalNotes' => $notes,
                    'stockRestored' => $stockRestored,
                ];
                if ($trackingNumber !== null && $trackingNumber !== '') {
                    $patchFields['trackingNumber'] = $trackingNumber;
                }
                if ($courier !== null && $courier !== '') {
                    $patchFields['courier'] = $courier;
                }

                $writes[] = $this->firestore->buildUpdateWithPrecondition(
                    'orders',
                    $orderId,
                    $patchFields,
                    (string) ($order['_updateTime'] ?? ''),
                    array_keys($patchFields)
                );

                return [
                    'writes' => $writes,
                    'result' => array_merge($order, $patchFields),
                ];
            });

            $this->logger->info('order_status_updated', [
                'orderId' => $orderId,
                'newStatus' => $newStatus,
                'adminUid' => $admin['uid'],
            ]);

            return [
                'status' => 200,
                'body' => [
                    'success' => true,
                    'order' => $this->sanitizeOrderForAdmin($updatedOrder),
                ],
            ];
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            if (str_starts_with($msg, 'NOT_FOUND:')) {
                return ['status' => 404, 'body' => ['success' => false, 'error' => 'Order not found.']];
            }
            if (str_starts_with($msg, 'CONFLICT:')) {
                return ['status' => 409, 'body' => ['success' => false, 'error' => substr($msg, 9)]];
            }
            if ($msg === 'TRANSACTION_CONFLICT') {
                return ['status' => 409, 'body' => ['success' => false, 'error' => 'Concurrent update detected. Please refresh and try again.']];
            }
            $this->logger->error('order_status_update_failed', ['orderId' => $orderId, 'error' => $msg]);
            return ['status' => 500, 'body' => ['success' => false, 'error' => 'Failed to update order status.']];
        }
    }

    /**
     * Builds atomic inventory restoration writes for catalog variants and tracked custom box/ingredient usage.
     * Callers MUST verify stockDeducted === true && stockRestored === false inside the active transaction.
     *
     * @return list<array>
     */
    public function buildStockRestoreWrites(array $order, string $tx): array
    {
        $writes = [];
        $productCache = [];

        foreach ((array) ($order['items'] ?? []) as $item) {
            if (!is_array($item)) {
                continue;
            }
            $pid = (string) ($item['productId'] ?? '');
            $vid = (string) ($item['variantId'] ?? '');
            $qty = (int) ($item['quantity'] ?? 0);
            if ($pid === '' || $vid === '' || $qty <= 0 || str_starts_with($pid, 'custom-')) {
                continue;
            }
            if (!isset($productCache[$pid])) {
                $p = $this->firestore->getDocument('products', $pid, $tx);
                if (is_array($p)) {
                    $productCache[$pid] = $p;
                }
            }
            if (!isset($productCache[$pid])) {
                continue;
            }
            foreach ((array) ($productCache[$pid]['variants'] ?? []) as $idx => $v) {
                if (is_array($v) && (string) ($v['id'] ?? '') === $vid) {
                    $productCache[$pid]['variants'][$idx]['stock'] = (int) ($v['stock'] ?? 0) + $qty;
                    $productCache[$pid]['inStock'] = true;
                    $productCache[$pid]['_dirty'] = true;
                    break;
                }
            }
        }

        foreach ($productCache as $pid => $prodDoc) {
            if (!empty($prodDoc['_dirty'])) {
                $writes[] = $this->firestore->buildUpdateWithPrecondition(
                    'products',
                    (string) $pid,
                    [
                        'variants' => $prodDoc['variants'],
                        'inStock' => true,
                    ],
                    (string) ($prodDoc['_updateTime'] ?? ''),
                    ['variants', 'inStock']
                );
            }
        }

        $customUsage = is_array($order['customStockUsage'] ?? null) ? $order['customStockUsage'] : [];
        foreach ((array) ($customUsage['boxes'] ?? []) as $boxId => $usedQty) {
            $usedQtyInt = (int) $usedQty;
            if ($usedQtyInt <= 0 || !RequestValidator::isValidDocId((string) $boxId)) {
                continue;
            }
            $boxDoc = $this->firestore->getDocument('shahi_boxes', (string) $boxId, $tx);
            if (is_array($boxDoc) && $this->resolveInventoryPolicy($boxDoc, 'stock') === 'tracked') {
                $newStock = max(0, (int) ($boxDoc['stock'] ?? 0)) + $usedQtyInt;
                $writes[] = $this->firestore->buildUpdateWithPrecondition(
                    'shahi_boxes',
                    (string) $boxId,
                    [
                        'stock' => $newStock,
                        'inStock' => $newStock > 0,
                    ],
                    (string) ($boxDoc['_updateTime'] ?? ''),
                    ['stock', 'inStock']
                );
            }
        }

        foreach ((array) ($customUsage['ingredients'] ?? []) as $ingId => $usedGrams) {
            $usedGramsInt = (int) $usedGrams;
            if ($usedGramsInt <= 0 || !RequestValidator::isValidDocId((string) $ingId)) {
                continue;
            }
            $ingDoc = $this->firestore->getDocument('shahi_ingredients', (string) $ingId, $tx);
            if (is_array($ingDoc) && $this->resolveInventoryPolicy($ingDoc, 'stockGrams') === 'tracked') {
                $newGrams = max(0, (int) ($ingDoc['stockGrams'] ?? 0)) + $usedGramsInt;
                $writes[] = $this->firestore->buildUpdateWithPrecondition(
                    'shahi_ingredients',
                    (string) $ingId,
                    [
                        'stockGrams' => $newGrams,
                        'inStock' => $newGrams > 0,
                    ],
                    (string) ($ingDoc['_updateTime'] ?? ''),
                    ['stockGrams', 'inStock']
                );
            }
        }

        return $writes;
    }

    private function verifyCustomBuildItem(
        array $rawItem,
        array $customBuild,
        int $qty,
        string $tx,
        array &$boxCache,
        array &$ingredientCache,
        array &$customBoxUsage,
        array &$customIngredientUsage,
        bool $deductStock = true
    ): array {
        $kind = (string) ($customBuild['kind'] ?? '');
        $items = (array) ($customBuild['items'] ?? []);

        if (empty($items) || count($items) > 40) {
            throw new RuntimeException('VALIDATION:Custom selection contains an invalid number of ingredients.');
        }

        if ($kind === 'shahi-box') {
            $boxId = RequestValidator::cleanString($customBuild['boxId'] ?? '', 128);
            if (!RequestValidator::isValidDocId($boxId)) {
                throw new RuntimeException('VALIDATION:Invalid Shahi gift box selection.');
            }
            if (!isset($boxCache[$boxId])) {
                $loadedBox = $this->firestore->getDocument('shahi_boxes', $boxId, $tx);
                if (!is_array($loadedBox)) {
                    throw new RuntimeException('VALIDATION:Selected Shahi gift box packaging is unavailable.');
                }
                $boxCache[$boxId] = $loadedBox;
            }
            $boxDoc = &$boxCache[$boxId];
            if (isset($boxDoc['inStock']) && $boxDoc['inStock'] === false) {
                throw new RuntimeException('STOCK:Selected Shahi gift box (' . ($boxDoc['name'] ?? $boxId) . ') is currently out of stock.');
            }

            if ($this->resolveInventoryPolicy($boxDoc, 'stock') === 'tracked') {
                $currentBoxStock = (int) ($boxDoc['stock'] ?? 0);
                if ($currentBoxStock < $qty) {
                    throw new RuntimeException(sprintf(
                        'STOCK:Insufficient stock for %s. Available: %d.',
                        (string) ($boxDoc['name'] ?? 'Shahi Box'),
                        $currentBoxStock
                    ));
                }
                $boxDoc['stock'] = $currentBoxStock - $qty;
                $boxDoc['inStock'] = $boxDoc['stock'] > 0;
                if ($deductStock) {
                    $boxDoc['_dirty'] = true;
                }
                $customBoxUsage[$boxId] = ($customBoxUsage[$boxId] ?? 0) + $qty;
            }

            $capacity = (int) ($boxDoc['capacity'] ?? 4);
            if (count($items) < 2 || count($items) > $capacity) {
                throw new RuntimeException("VALIDATION:Shahi Mix Box requires between 2 and {$capacity} fillings.");
            }

            $fillingsTotal = 0;
            $totalGrams = 0;
            $descParts = [];

            foreach ($items as $entry) {
                $ingId = RequestValidator::cleanString($entry['ingredientId'] ?? '', 128);
                $portionId = RequestValidator::cleanString($entry['portionId'] ?? '', 128);
                if (!RequestValidator::isValidDocId($ingId)) {
                    throw new RuntimeException('VALIDATION:Invalid ingredient selection.');
                }
                if (!isset($ingredientCache[$ingId])) {
                    $loadedIng = $this->firestore->getDocument('shahi_ingredients', $ingId, $tx);
                    if (!is_array($loadedIng)) {
                        throw new RuntimeException('VALIDATION:Selected ingredient is currently unavailable.');
                    }
                    $ingredientCache[$ingId] = $loadedIng;
                }
                $ing = &$ingredientCache[$ingId];
                if (empty($ing['inStock'])) {
                    throw new RuntimeException('STOCK:Selected ingredient (' . ($ing['name'] ?? $ingId) . ') is currently out of stock.');
                }

                $matchedPortion = null;
                foreach ((array) ($ing['portions'] ?? []) as $p) {
                    if (is_array($p) && (string) ($p['id'] ?? '') === $portionId) {
                        $matchedPortion = $p;
                        break;
                    }
                }
                if ($matchedPortion === null) {
                    throw new RuntimeException('VALIDATION:Selected portion weight is invalid for ' . ($ing['name'] ?? 'ingredient') . '.');
                }

                $portionGrams = max(1, (int) ($matchedPortion['weightGrams'] ?? $this->inferGramsFromWeight((string) ($matchedPortion['weight'] ?? ''))));
                if ($this->resolveInventoryPolicy($ing, 'stockGrams') === 'tracked') {
                    $neededGrams = $portionGrams * $qty;
                    $currentGrams = (int) ($ing['stockGrams'] ?? 0);
                    if ($currentGrams < $neededGrams) {
                        throw new RuntimeException(sprintf(
                            'STOCK:Insufficient stock for %s. Available: %dg.',
                            (string) ($ing['name'] ?? 'ingredient'),
                            $currentGrams
                        ));
                    }
                    $ing['stockGrams'] = $currentGrams - $neededGrams;
                    $ing['inStock'] = $ing['stockGrams'] > 0;
                    if ($deductStock) {
                        $ing['_dirty'] = true;
                    }
                    $customIngredientUsage[$ingId] = ($customIngredientUsage[$ingId] ?? 0) + $neededGrams;
                }

                $fillingsTotal += (int) round((float) $matchedPortion['price']);
                $totalGrams += $portionGrams;
                $descParts[] = ($ing['name'] ?? 'Item') . ' (' . ($matchedPortion['weight'] ?? '') . ')';
            }
            unset($ing);

            $unitPrice = (int) round((float) ($boxDoc['basePrice'] ?? 0)) + $fillingsTotal;
            $lineSubtotal = $unitPrice * $qty;
            $boxName = (string) ($boxDoc['name'] ?? 'Gift Box');
            $boxImage = (string) ($boxDoc['image'] ?? '');
            unset($boxDoc);

            return [
                'lineSubtotal' => $lineSubtotal,
                'orderItem' => [
                    'productId' => 'custom-shahi-' . $boxId,
                    'productName' => 'Custom Shahi Mix (' . ($boxName !== '' ? $boxName : 'Gift Box') . ')',
                    'variantId' => RequestValidator::cleanString($rawItem['variantId'] ?? ('var-shahi-' . $boxId), 128),
                    'variantWeight' => $totalGrams . 'g Total (' . count($items) . ' Fillings) [' . implode(', ', $descParts) . ']',
                    'sku' => 'SHAHI-CUSTOM',
                    'price' => $unitPrice,
                    'quantity' => $qty,
                    'subtotal' => $lineSubtotal,
                    'imageUrl' => $boxImage,
                ],
            ];
        }

        if ($kind === 'custom-mix') {
            $title = RequestValidator::cleanString($customBuild['title'] ?? 'Bespoke Pantry Mix', 100);
            $mixPrice = 0;
            $totalGrams = 0;
            $descParts = [];
            $firstImage = '';

            foreach ($items as $entry) {
                $ingId = RequestValidator::cleanString($entry['ingredientId'] ?? '', 128);
                $weightLabel = RequestValidator::cleanString($entry['weightLabel'] ?? '', 20);
                $multiplier = max(1, min(50, (int) ($entry['multiplier'] ?? 1)));
                if (!RequestValidator::isValidDocId($ingId)) {
                    throw new RuntimeException('VALIDATION:Invalid mix ingredient selection.');
                }

                if (!isset($ingredientCache[$ingId])) {
                    $loadedIng = $this->firestore->getDocument('shahi_ingredients', $ingId, $tx);
                    if (!is_array($loadedIng)) {
                        throw new RuntimeException('VALIDATION:One or more selected mix ingredients are unavailable.');
                    }
                    $ingredientCache[$ingId] = $loadedIng;
                }
                $ing = &$ingredientCache[$ingId];
                if (empty($ing['inStock'])) {
                    throw new RuntimeException('STOCK:Selected ingredient (' . ($ing['name'] ?? $ingId) . ') is currently out of stock.');
                }
                if ($firstImage === '' && !empty($ing['image'])) {
                    $firstImage = (string) $ing['image'];
                }

                [$portionPrice, $gramsPerUnit] = $this->computeIngredientWeightPrice($ing, $weightLabel);
                if ($this->resolveInventoryPolicy($ing, 'stockGrams') === 'tracked') {
                    $neededGrams = $gramsPerUnit * $multiplier * $qty;
                    $currentGrams = (int) ($ing['stockGrams'] ?? 0);
                    if ($currentGrams < $neededGrams) {
                        throw new RuntimeException(sprintf(
                            'STOCK:Insufficient stock for %s. Available: %dg.',
                            (string) ($ing['name'] ?? 'ingredient'),
                            $currentGrams
                        ));
                    }
                    $ing['stockGrams'] = $currentGrams - $neededGrams;
                    $ing['inStock'] = $ing['stockGrams'] > 0;
                    if ($deductStock) {
                        $ing['_dirty'] = true;
                    }
                    $customIngredientUsage[$ingId] = ($customIngredientUsage[$ingId] ?? 0) + $neededGrams;
                }

                $mixPrice += $portionPrice * $multiplier;
                $totalGrams += $gramsPerUnit * $multiplier;
                $descParts[] = ($ing['name'] ?? 'Item') . ' (' . ($gramsPerUnit * $multiplier) . 'g)';
            }
            unset($ing);

            $lineSubtotal = $mixPrice * $qty;
            return [
                'lineSubtotal' => $lineSubtotal,
                'orderItem' => [
                    'productId' => 'custom-mix',
                    'productName' => $title !== '' ? $title : 'Bespoke Pantry Mix',
                    'variantId' => RequestValidator::cleanString($rawItem['variantId'] ?? 'var-custom-mix', 128),
                    'variantWeight' => $totalGrams . 'g [' . implode(' + ', $descParts) . ']',
                    'sku' => 'ZDS-CUSTOM-MIX',
                    'price' => $mixPrice,
                    'quantity' => $qty,
                    'subtotal' => $lineSubtotal,
                    'imageUrl' => $firstImage,
                ],
            ];
        }

        throw new RuntimeException('VALIDATION:Unsupported custom build item type.');
    }

    private function resolveInventoryPolicy(array $doc, string $stockKey): string
    {
        if (isset($doc['inventoryPolicy']) && in_array($doc['inventoryPolicy'], ['tracked', 'unlimited'], true)) {
            return (string) $doc['inventoryPolicy'];
        }
        return array_key_exists($stockKey, $doc) ? 'tracked' : 'unlimited';
    }

    private function inferGramsFromWeight(string $label): int
    {
        return match (strtolower(trim($label))) {
            '10g' => 10,
            '50g' => 50,
            '100g' => 100,
            '250g' => 250,
            '500g' => 500,
            '1kg' => 1000,
            default => 100,
        };
    }

    private function computeIngredientWeightPrice(array $ing, string $weightLabel): array
    {
        $portionMap = [];
        foreach ((array) ($ing['portions'] ?? []) as $p) {
            if (is_array($p) && !empty($p['weight'])) {
                $portionMap[(string) $p['weight']] = $p;
            }
        }

        $gramsMap = [
            '10g' => 10,
            '50g' => 50,
            '100g' => 100,
            '250g' => 250,
            '500g' => 500,
            '1kg' => 1000,
        ];

        if (!isset($gramsMap[$weightLabel])) {
            throw new RuntimeException('VALIDATION:Unsupported custom ingredient portion weight.');
        }

        if (isset($portionMap[$weightLabel])) {
            return [
                (int) round((float) $portionMap[$weightLabel]['price']),
                (int) ($portionMap[$weightLabel]['weightGrams'] ?? $gramsMap[$weightLabel]),
            ];
        }

        $p1k = isset($portionMap['1kg']) ? (float) $portionMap['1kg']['price'] : null;
        $p500 = isset($portionMap['500g']) ? (float) $portionMap['500g']['price'] : null;
        $p250 = isset($portionMap['250g']) ? (float) $portionMap['250g']['price'] : null;
        $p100 = isset($portionMap['100g']) ? (float) $portionMap['100g']['price'] : null;
        $p50 = isset($portionMap['50g']) ? (float) $portionMap['50g']['price'] : null;
        $p10 = isset($portionMap['10g']) ? (float) $portionMap['10g']['price'] : null;

        $base100g = $p100
            ?? ($p250 !== null ? round($p250 / 2.5)
            : ($p500 !== null ? round($p500 / 5)
            : ($p1k !== null ? round($p1k / 10) : 150)));
        $base1kg = $p1k ?? ($p500 !== null ? $p500 * 2 : ($p250 !== null ? $p250 * 4 : $base100g * 10));

        $price = match ($weightLabel) {
            '10g' => $p10 ?? max(15, round($base100g / 10)),
            '50g' => $p50 ?? max(50, round($base100g / 2)),
            '100g' => $base100g,
            '250g' => $p250 ?? round($base100g * 2.375),
            '500g' => $p500 ?? round($base100g * 4.625),
            '1kg' => $base1kg,
            default => $base100g,
        };

        return [(int) round($price), $gramsMap[$weightLabel]];
    }

    private function isCouponExpired(string $expiryDate): bool
    {
        $trimmed = trim($expiryDate);
        if ($trimmed === '') {
            return false;
        }
        $tz = new \DateTimeZone('Asia/Karachi');
        $dt = \DateTimeImmutable::createFromFormat('!Y-m-d', $trimmed, $tz);
        if ($dt !== false && $dt->format('Y-m-d') === $trimmed) {
            $endOfDay = $dt->setTime(23, 59, 59);
            return time() > $endOfDay->getTimestamp();
        }
        $ts = strtotime($trimmed);
        if ($ts === false) {
            return true;
        }
        return time() > $ts;
    }

    public function computeOrderFingerprint(array $input, string $couponCode): string
    {
        $normalizedItems = [];
        foreach ((array) ($input['items'] ?? []) as $rawItem) {
            if (!is_array($rawItem)) {
                continue;
            }
            $entry = [
                'productId' => RequestValidator::cleanString($rawItem['productId'] ?? '', 128),
                'variantId' => RequestValidator::cleanString($rawItem['variantId'] ?? '', 128),
                'quantity' => (int) ($rawItem['quantity'] ?? 0),
            ];
            if (is_array($rawItem['customBuild'] ?? null)) {
                $cb = $rawItem['customBuild'];
                $cbItems = [];
                foreach ((array) ($cb['items'] ?? []) as $sub) {
                    if (!is_array($sub)) {
                        continue;
                    }
                    $cbItems[] = [
                        'ingredientId' => RequestValidator::cleanString($sub['ingredientId'] ?? '', 128),
                        'portionId' => RequestValidator::cleanString($sub['portionId'] ?? '', 128),
                        'weightLabel' => RequestValidator::cleanString($sub['weightLabel'] ?? '', 20),
                        'multiplier' => (int) ($sub['multiplier'] ?? 1),
                    ];
                }
                $entry['customBuild'] = [
                    'kind' => RequestValidator::cleanString($cb['kind'] ?? '', 40),
                    'boxId' => RequestValidator::cleanString($cb['boxId'] ?? '', 128),
                    'title' => RequestValidator::cleanString($cb['title'] ?? '', 100),
                    'items' => $cbItems,
                ];
            }
            $normalizedItems[] = $entry;
        }

        $canonical = [
            'customerName' => RequestValidator::cleanString($input['customerName'] ?? '', 100),
            'normalizedPhone' => RequestValidator::normalizePhone((string) ($input['customerPhone'] ?? '')),
            'customerEmail' => RequestValidator::cleanString($input['customerEmail'] ?? '', 100),
            'city' => RequestValidator::cleanString($input['city'] ?? '', 50),
            'province' => RequestValidator::cleanString($input['province'] ?? '', 50),
            'address' => RequestValidator::cleanString($input['address'] ?? '', 300),
            'specialInstructions' => RequestValidator::cleanString($input['specialInstructions'] ?? '', 500),
            'paymentMethod' => (string) ($input['paymentMethod'] ?? ''),
            'bankReference' => RequestValidator::cleanString($input['bankReference'] ?? '', 120),
            'couponCode' => $couponCode,
            'items' => $normalizedItems,
        ];

        return hash('sha256', json_encode($canonical, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '');
    }

    public function sanitizeOrderForCustomer(array $order): array
    {
        unset($order['trackingTokenHash'], $order['idempotencyKey'], $order['normalizedPhone'], $order['_docId'], $order['_updateTime']);
        return $order;
    }

    private function sanitizeOrderForAdmin(array $order): array
    {
        unset($order['trackingTokenHash'], $order['idempotencyKey'], $order['normalizedPhone'], $order['_docId'], $order['_updateTime']);
        return $order;
    }
}
