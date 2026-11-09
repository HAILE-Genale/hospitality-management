<?php
/**
 * Delivery QR verification workflow tests.
 *
 * Runs against the local database (same credentials as the app) using the
 * shared \App\Services\DeliveryQrService — the same service the api.php
 * endpoints call. Every fixture created is removed after the run.
 *
 * Usage (from repo root): php tests/run_delivery_qr_tests.php
 * Exit code 0 = all green, 1 = failures.
 */
require __DIR__ . '/../app/bootstrap.php';

use App\Core\Database;
use App\Services\DeliveryQrService;

$pass = 0;
$fail = 0;
function ok(bool $cond, string $label): void {
    global $pass, $fail;
    if ($cond) { $pass++; echo "  PASS  $label\n"; }
    else       { $fail++; echo "  FAIL  $label\n"; }
}

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */
function fixtureIds(): array {
    return [
        'business_id'   => null,
        'branch_id'     => null,
        'role_id'       => null,
        'role_created'  => false,
        'users'         => [],   // user ids created (in order)
        'drivers'       => [],   // delivery_drivers ids created
        'orders'        => [],
        'deliveries'    => [],
        'customers'     => [],
    ];
}

function makeFixtures(Database $db, array &$ids): void {
    $suffix = bin2hex(random_bytes(4));
    $ids['business_id'] = (int) $db->insert('INSERT INTO businesses(name) VALUES (?)', ["TestBiz-" . $suffix]);
    $ids['branch_id']   = (int) $db->insert('INSERT INTO branches(business_id, name) VALUES (?,?)', [$ids['business_id'], "TestBranch-" . $suffix]);

    $role = $db->one("SELECT id FROM roles WHERE name='Driver' LIMIT 1");
    if ($role) { $ids['role_id'] = (int) $role['id']; }
    else {
        $ids['role_id']       = (int) $db->insert("INSERT INTO roles(name) VALUES ('Driver')");
        $ids['role_created']  = true;
    }

    foreach (['A', 'B'] as $which) {
        $userId = (int) $db->insert(
            'INSERT INTO users(branch_id, role_id, name, email, password_hash) VALUES (?,?,?,?,?)',
            [$ids['branch_id'], $ids['role_id'], "Driver $which", "driver$which-$suffix@example.test", password_hash('test', PASSWORD_DEFAULT)]
        );
        $ids['users'][] = $userId;
        $driverId = (int) $db->insert(
            'INSERT INTO delivery_drivers(branch_id, name, user_id, status) VALUES (?,?,?,?)',
            [$ids['branch_id'], "Driver $which", $userId, 'available']
        );
        $ids['drivers'][] = $driverId;
    }
}

function makeOrder(Database $db, array &$ids, string $orderType = 'delivery', string $status = 'confirmed'): int {
    $no = 'TEST-' . date('YmdHis') . '-' . bin2hex(random_bytes(3));
    $oid = (int) $db->insert(
        'INSERT INTO orders(order_no, branch_id, order_type, status, total) VALUES (?,?,?,?,?)',
        [$no, $ids['branch_id'], $orderType, $status, 1000]
    );
    $ids['orders'][] = $oid;
    return $oid;
}

function makeDelivery(Database $db, array &$ids, int $orderId, ?int $driverId): int {
    $doid = (int) $db->insert(
        'INSERT INTO delivery_orders(order_id, status, driver_id, assigned_at) VALUES (?,?,?,NOW())',
        [$orderId, $driverId ? 'assigned' : 'pending', $driverId]
    );
    $ids['deliveries'][] = $doid;
    return $doid;
}

function makePayment(Database $db, int $orderId, string $status, string $gateway = 'cash'): void {
    $ref = 'REF-' . bin2hex(random_bytes(6));
    $db->insert(
        'INSERT INTO payments(order_id, gateway, reference, amount, currency, status, paid_at) VALUES (?,?,?,?,?,?,?)',
        [$orderId, $gateway, $ref, 1000, 'ETB', $status, $status === 'paid' ? date('Y-m-d H:i:s') : null]
    );
}

function makeCustomerWithAddress(Database $db, array &$ids, int $orderId): void {
    $cid = (int) $db->insert('INSERT INTO customers(name, phone) VALUES (?,?)', ['Test Customer', '+251999999999']);
    $ids['customers'][] = $cid;
    $aid = (int) $db->insert('INSERT INTO customer_addresses(customer_id, address) VALUES (?,?)', [$cid, 'Bole Road 123, Addis Ababa']);
    $db->execute('UPDATE orders SET customer_id=? WHERE id=?', [$cid, $orderId]);
    $db->execute('UPDATE delivery_orders SET address_id=? WHERE order_id=?', [$aid, $orderId]);
}

function cleanup(Database $db, array $ids): void {
    if (!$ids['business_id']) return;
    // FK-safe reverse order.
    if ($ids['orders']) {
        $in = implode(',', array_fill(0, count($ids['orders']), '?'));
        $db->execute("DELETE FROM payments WHERE order_id IN ($in)", $ids['orders']);
        $db->execute("DELETE FROM delivery_orders WHERE order_id IN ($in)", $ids['orders']);
        $db->execute("DELETE FROM kitchen_orders WHERE order_id IN ($in)", $ids['orders']);
        $db->execute("DELETE FROM order_items WHERE order_id IN ($in)", $ids['orders']);
        $db->execute("DELETE FROM orders WHERE id IN ($in)", $ids['orders']);
    }
    if ($ids['customers']) {
        $in = implode(',', array_fill(0, count($ids['customers']), '?'));
        $db->execute("DELETE FROM customer_addresses WHERE customer_id IN ($in)", $ids['customers']);
        $db->execute("DELETE FROM customers WHERE id IN ($in)", $ids['customers']);
    }
    if ($ids['drivers']) {
        $in = implode(',', array_fill(0, count($ids['drivers']), '?'));
        $db->execute("DELETE FROM delivery_drivers WHERE id IN ($in)", $ids['drivers']);
    }
    if ($ids['users']) {
        $in = implode(',', array_fill(0, count($ids['users']), '?'));
        $db->execute("DELETE FROM users WHERE id IN ($in)", $ids['users']);
    }
    if ($ids['role_created'] && $ids['role_id']) {
        $db->execute('DELETE FROM roles WHERE id=? AND name=?', [$ids['role_id'], 'Driver']);
    }
    $db->execute('DELETE FROM branches WHERE id=?', [$ids['branch_id']]);
    $db->execute('DELETE FROM businesses WHERE id=?', [$ids['business_id']]);
}

/* ------------------------------------------------------------------ *
 * Test run
 * ------------------------------------------------------------------ */
$db = $GLOBALS['db'];
$ids = fixtureIds();

try {
    makeFixtures($db, $ids);
    [$userA, $userB] = $ids['users'];
    [$driverA, $driverB] = $ids['drivers'];

    echo "Delivery QR verification workflow\n";
    echo "=================================\n";

/* 1+16. Token is only issued once payment is verified paid. */
    $oid = makeOrder($db, $ids, 'delivery');
    makeDelivery($db, $ids, $oid, $driverA);
    makePayment($db, $oid, 'pending', 'chapa');
    ok(DeliveryQrService::issueTokenIfPaid($db, $oid) === null, '1. No token before payment is paid (chapa pending)');

    makePayment($db, $oid, 'paid', 'chapa'); // new latest payment = paid
    $token = DeliveryQrService::issueTokenIfPaid($db, $oid);
    ok($token !== null, '2. Token issued once payment is verified paid');
    ok($token !== null && DeliveryQrService::isValidToken($token), '2b. Token is 64 random hex chars');

/* 3. Idempotent re-issue keeps the same token. */
    ok(DeliveryQrService::issueTokenIfPaid($db, $oid) === $token, '3. Token issuance is idempotent (same value returned)');

/* 4. Tokens are unique per order. */
    $oid2 = makeOrder($db, $ids, 'delivery');
    makeDelivery($db, $ids, $oid2, $driverA);
    makePayment($db, $oid2, 'paid');
    $token2 = DeliveryQrService::issueTokenIfPaid($db, $oid2);
    ok($token2 !== null && $token2 !== $token, '4. Tokens differ between orders');

/* 5. Dine-in orders never get a delivery token. */
    $dineId = makeOrder($db, $ids, 'dine_in');
    makePayment($db, $dineId, 'paid');
    ok(DeliveryQrService::issueTokenIfPaid($db, $dineId) === null, '5. Dine-in orders get no delivery token even when paid');

/* 6. Malformed / empty tokens rejected. */
    $v = DeliveryQrService::verifyForDriver($db, '', $userA);
    ok(($v['error'] ?? '') === 'token required', '6. verifyForDriver: missing token rejected');
    $v = DeliveryQrService::verifyForDriver($db, 'not-a-valid-token', $userA);
    ok(($v['error'] ?? '') === 'Invalid or expired QR token', '6b. verifyForDriver: malformed token rejected');

/* 7. Driver without a dispatch profile is rejected. */
    $noProfileUser = (int) $db->insert(
        'INSERT INTO users(branch_id, role_id, name, email, password_hash) VALUES (?,?,?,?,?)',
        [$ids['branch_id'], $ids['role_id'], 'No Profile', 'noprofile-' . bin2hex(random_bytes(4)) . '@example.test', password_hash('x', PASSWORD_DEFAULT)]
    );
    $ids['users'][] = $noProfileUser;
    $v = DeliveryQrService::verifyForDriver($db, $token, $noProfileUser);
    ok(($v['error'] ?? '') === 'No dispatch driver profile is linked to your account', '7. Driver with no dispatch profile rejected');

/* 8. A driver cannot verify a delivery assigned to someone else. */
    $v = DeliveryQrService::verifyForDriver($db, $token, $userB);
    ok(($v['error'] ?? '') === 'This delivery is not assigned to you', '8. Cross-driver verification rejected');

/* 9. Assigned driver verifies paid delivery -> info returned, nothing mutated. */
    makeCustomerWithAddress($db, $ids, $oid);
    $v = DeliveryQrService::verifyForDriver($db, $token, $userA);
    ok(!empty($v['delivery']['order_no']), '9. verifyForDriver returns delivery info for assigned paid delivery');
    ok(($v['delivery']['payment_status'] ?? '') === 'paid' && ($v['delivery']['address'] ?? '') === 'Bole Road 123, Addis Ababa', '9b. Info includes payment + address (non-sensitive)');
    $still = $db->one('SELECT status FROM delivery_orders WHERE id=?', [$ids['deliveries'][0]]);
    ok($still['status'] === 'assigned', '9c. Verify is read-only (status unchanged)');

/* 10. Confirm rejected while payment not paid. */
    $unpaidOid = makeOrder($db, $ids, 'delivery');
    makeDelivery($db, $ids, $unpaidOid, $driverA);
    makePayment($db, $unpaidOid, 'pending');
    $unpaidToken = DeliveryQrService::issueTokenIfPaid($db, $unpaidOid);
    $v = DeliveryQrService::confirmForDriver($db, (string) $unpaidToken, $userA); // no token since unpaid
    ok(($v['error'] ?? '') === 'token required' || ($v['error'] ?? '') === 'Invalid or expired QR token', '10. Confirm with unpaid delivery cannot succeed');

/* 14. Cross-driver confirm rejected and delivery remains intact. */
    $xOid = makeOrder($db, $ids, 'delivery');
    makeDelivery($db, $ids, $xOid, $driverA);
    makePayment($db, $xOid, 'paid');
    $xToken = DeliveryQrService::issueTokenIfPaid($db, $xOid);
    $v = DeliveryQrService::confirmForDriver($db, (string) $xToken, $userB);
    ok(($v['error'] ?? '') === 'This delivery is not assigned to you', '14. Cross-driver confirm rejected');
    $xDo = $db->one('SELECT status FROM delivery_orders WHERE order_id=?', [$xOid]);
    ok($xDo['status'] === 'assigned', '14b. Delivery untouched after rejected cross-driver confirm');

/* 11. Confirm rejected when delivery already delivered (stale/legacy row). */
    $legacyOid = makeOrder($db, $ids, 'delivery');
    makeDelivery($db, $ids, $legacyOid, $driverA);
    makePayment($db, $legacyOid, 'paid');
    $legacyToken = DeliveryQrService::issueTokenIfPaid($db, $legacyOid);
    $db->execute("UPDATE delivery_orders SET status='delivered', delivered_at=NOW() WHERE order_id=?", [$legacyOid]); // token kept (simulate legacy)
    $v = DeliveryQrService::confirmForDriver($db, (string) $legacyToken, $userA);
    ok(($v['error'] ?? '') === 'This delivery has already been completed', '11. Confirm on already-delivered delivery rejected');

/* 12. Successful confirm: status, delivered_by, token invalidation, driver freed. */
    $cOid = makeOrder($db, $ids, 'delivery');
    makeDelivery($db, $ids, $cOid, $driverA);
    makeCustomerWithAddress($db, $ids, $cOid);
    makePayment($db, $cOid, 'paid');
    $db->execute("UPDATE delivery_drivers SET status='busy' WHERE id=?", [$driverA]);
    $cToken = DeliveryQrService::issueTokenIfPaid($db, $cOid);
    $v = DeliveryQrService::confirmForDriver($db, (string) $cToken, $userA);
    ok(isset($v['delivery']) && $v['delivery']['status'] === 'delivered', '12. Assigned driver confirms delivery');
    $do = $db->one('SELECT status, delivered_at, delivered_by, verify_token FROM delivery_orders WHERE order_id=?', [$cOid]);
    ok($do['status'] === 'delivered' && $do['delivered_at'] !== null, '12b. delivery_orders.status=delivered and delivered_at recorded');
    ok((int) $do['delivered_by'] === $userA, '12c. delivered_by recorded');
    ok($do['verify_token'] === null, '12d. token invalidated (NULL) — QR cannot be reused');
    $orderSt = $db->one('SELECT status FROM orders WHERE id=?', [$cOid]);
    ok($orderSt['status'] === 'delivered', '12e. orders.status=delivered');
    $drvSt = $db->one('SELECT status FROM delivery_drivers WHERE id=?', [$driverA]);
    ok($drvSt['status'] === 'available', '12f. driver returned to available');

/* 13. A second confirm after completion is rejected (no double completion). */
    $v = DeliveryQrService::confirmForDriver($db, (string) $cToken, $userA);
    ok(($v['error'] ?? '') === 'Invalid or expired QR token', '13. Double-confirm rejected — token invalidated after completion');
    $do2 = $db->one('SELECT status, delivered_at FROM delivery_orders WHERE order_id=?', [$cOid]);
    ok($do2['status'] === 'delivered', '13b. Delivery stays delivered, nothing regressed');

/* 15. Cancelled order — no token, and both verify + confirm rejected. */
    $cancOid = makeOrder($db, $ids, 'delivery', 'cancelled');
    makeDelivery($db, $ids, $cancOid, $driverA);
    makePayment($db, $cancOid, 'paid');
    ok(DeliveryQrService::issueTokenIfPaid($db, $cancOid) === null, '15. No token issued for cancelled orders');
    $cancDo = $db->one('SELECT id FROM delivery_orders WHERE order_id=?', [$cancOid]);
    $forcedToken = bin2hex(random_bytes(32));
    $db->execute('UPDATE delivery_orders SET verify_token=? WHERE id=?', [$forcedToken, $cancDo['id']]);
    $v = DeliveryQrService::verifyForDriver($db, $forcedToken, $userA);
    ok(($v['error'] ?? '') === 'Order was cancelled', '15b. verify rejected for cancelled order');

/* 17. Empty token on confirm rejected. */
    $v = DeliveryQrService::confirmForDriver($db, '', $userA);
    ok(($v['error'] ?? '') === 'token required', '17. confirm with empty token rejected');

    echo "=================================\n";
    echo "Totals: passed=$pass failed=$fail\n";
} finally {
    if (isset($db)) cleanup($db, $ids);
}

exit($fail ? 1 : 0);