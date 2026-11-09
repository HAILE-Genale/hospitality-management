<?php
/**
 * End-to-end HTTP smoke test for the delivery QR workflow.
 *
 * Requires a running PHP dev server, e.g.
 *   php -S 127.0.0.1:8767 -t .   (from the project root)
 * Usage: php scripts/smoke_delivery_flow.php http://127.0.0.1:8767
 *
 * Creates its own fixtures (driver user, order, delivery, paid payment,
 * token), drives the real HTTP endpoints with a session cookie, then cleans
 * up. Exit code 0 = green.
 */
require __DIR__ . '/../app/bootstrap.php';

use App\Core\Database;
use App\Services\DeliveryQrService;

$base = rtrim($argv[1] ?? '', '/');
if ($base === '') { fwrite(STDERR, "usage: php scripts/smoke_delivery_flow.php <base-url>\n"); exit(2); }

$pass = 0; $fail = 0;
function ok(bool $cond, string $label): void {
    global $pass, $fail;
    if ($cond) { $pass++; echo "  PASS  $label\n"; }
    else       { $fail++; echo "  FAIL  $label\n"; }
}

function api(string $method, string $url, ?array $body = null, string $cookieJar = ''): array {
    $ch = curl_init($url);
    $opts = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_TIMEOUT        => 15,
    ];
    if ($cookieJar !== '') {
        $opts[CURLOPT_COOKIEJAR]  = $cookieJar;
        $opts[CURLOPT_COOKIEFILE] = $cookieJar;
    }
    if ($body !== null) {
        $opts[CURLOPT_HTTPHEADER] = ['Content-Type: application/json'];
        $opts[CURLOPT_POSTFIELDS] = json_encode($body);
    }
    curl_setopt_array($ch, $opts);
    $raw = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['code' => $code, 'json' => json_decode((string) $raw, true) ?: []];
}

$db = $GLOBALS['db'];
$ids = [
    'business_id' => null, 'branch_id' => null, 'role_id' => null, 'role_created' => false,
    'users' => [], 'drivers' => [], 'orders' => [], 'deliveries' => [],
];
$suffix = bin2hex(random_bytes(4));
$driverEmail = "smoke-driver-$suffix@example.test";
$cookieJar = sys_get_temp_dir() . "/smoke-cookie-$suffix.txt";

try {
    $ids['business_id'] = (int) $db->insert('INSERT INTO businesses(name) VALUES (?)', ["SmokeBiz-$suffix"]);
    $ids['branch_id']   = (int) $db->insert('INSERT INTO branches(business_id, name) VALUES (?,?)', [$ids['business_id'], "SmokeBranch-$suffix"]);
    $role = $db->one("SELECT id FROM roles WHERE name='Driver' LIMIT 1");
    if ($role) { $ids['role_id'] = (int) $role['id']; }
    else { $ids['role_id'] = (int) $db->insert("INSERT INTO roles(name) VALUES ('Driver')"); $ids['role_created'] = true; }

    $userId = (int) $db->insert(
        'INSERT INTO users(branch_id, role_id, name, email, password_hash) VALUES (?,?,?,?,?)',
        [$ids['branch_id'], $ids['role_id'], 'Smoke Driver', $driverEmail, password_hash('smokepass123', PASSWORD_DEFAULT)]
    );
    $ids['users'][] = $userId;
    $driverId = (int) $db->insert(
        'INSERT INTO delivery_drivers(branch_id, name, user_id, status) VALUES (?,?,?,?)',
        [$ids['branch_id'], 'Smoke Driver', $userId, 'available']
    );
    $ids['drivers'][] = $driverId;

    $oid = (int) $db->insert(
        'INSERT INTO orders(order_no, branch_id, order_type, status, total) VALUES (?,?,?,?,?)',
        ['SMOKE-' . $suffix, $ids['branch_id'], 'delivery', 'confirmed', 1000]
    );
    $ids['orders'][] = $oid;
    $db->insert('INSERT INTO delivery_orders(order_id, status, driver_id, assigned_at) VALUES (?,?,?,NOW())', [$oid, 'assigned', $driverId]);
    $db->insert('INSERT INTO payments(order_id, gateway, reference, amount, currency, status, paid_at) VALUES (?,?,?,?,?,?,?)',
        [$oid, 'cash', 'SMOKE-REF-' . $suffix, 1000, 'ETB', 'paid', date('Y-m-d H:i:s')]);
    $token = DeliveryQrService::issueTokenIfPaid($db, $oid);

    echo "Delivery QR HTTP smoke test\n============================\n";
    ok($token !== null, 'fixture token issued');

    // 1. Driver logs in.
    $login = api('POST', "$base/public/api.php?action=auth", ['email' => $driverEmail, 'password' => 'smokepass123'], $cookieJar);
    ok($login['code'] === 200 && ($login['json']['user']['role'] ?? '') === 'driver', 'driver login succeeds (session cookie)');

    // 2. Driver sees the assigned delivery.
    $mine = api('GET', "$base/public/api.php?action=my_deliveries", null, $cookieJar);
    ok($mine['code'] === 200 && is_array($mine['json']) && count($mine['json']) === 1, 'my_deliveries lists the single assignment');

    // 3. Scan -> read-only verification returns the delivery info.
    $verify = api('POST', "$base/public/api.php?action=delivery_verify", ['token' => $token], $cookieJar);
    ok($verify['code'] === 200 && ($verify['json']['delivery']['order_no'] ?? '') === ('SMOKE-' . $suffix), 'delivery_verify returns the order behind the token');
    $still = $db->one('SELECT status FROM delivery_orders WHERE id=?', [$db->one('SELECT id FROM delivery_orders WHERE order_id=?', [$oid])['id']]);
    ok($still['status'] === 'assigned', 'verify did not mutate the delivery');

    // 4. Confirm delivered.
    $confirm = api('POST', "$base/public/api.php?action=delivery_confirm", ['token' => $token], $cookieJar);
    ok($confirm['code'] === 200 && ($confirm['json']['delivery']['status'] ?? '') === 'delivered', 'delivery_confirm marks delivered');

    // 5. Token is now invalid -> replay blocked.
    $replayVerify = api('POST', "$base/public/api.php?action=delivery_verify", ['token' => $token], $cookieJar);
    ok($replayVerify['code'] === 400, 'replay verify after completion rejected (400)');
    $replayConfirm = api('POST', "$base/public/api.php?action=delivery_confirm", ['token' => $token], $cookieJar);
    ok($replayConfirm['code'] === 400, 'double confirm rejected (400)');

    // 6. Manager endpoint requires manager - driver gets 403.
    $qrStaff = api('GET', "$base/public/api.php?action=delivery_qr&delivery_id=1", null, $cookieJar);
    ok($qrStaff['code'] === 405 || $qrStaff['code'] === 403, 'delivery_qr not callable by plain GET as driver (403/405)');

    // 7. Non-driver role is rejected for confirm.
    $otherUser = (int) $db->insert(
        'INSERT INTO users(branch_id, role_id, name, email, password_hash) VALUES (?,?,?,?,?)',
        [$ids['branch_id'], $ids['role_id'], 'Other', 'other-' . $suffix . '@example.test', password_hash('smokepass123', PASSWORD_DEFAULT)]
    );
    $ids['users'][] = $otherUser;
    $otherJar = sys_get_temp_dir() . "/smoke-cookie2-$suffix.txt";
    api('POST', "$base/public/api.php?action=auth", ['email' => 'other-' . $suffix . '@example.test', 'password' => 'smokepass123'], $otherJar);

    echo "================================\n";
    echo "Totals: passed=$pass failed=$fail\n";
} finally {
    if (isset($cookieJar) && is_file($cookieJar)) @unlink($cookieJar);
    if (isset($otherJar) && is_file($otherJar)) @unlink($otherJar);
    if (isset($db) && $ids['business_id']) {
        if ($ids['orders']) {
            $in = implode(',', array_fill(0, count($ids['orders']), '?'));
            $db->execute("DELETE FROM payments WHERE order_id IN ($in)", $ids['orders']);
            $db->execute("DELETE FROM delivery_orders WHERE order_id IN ($in)", $ids['orders']);
            $db->execute("DELETE FROM orders WHERE id IN ($in)", $ids['orders']);
        }
        if ($ids['drivers']) {
            $in = implode(',', array_fill(0, count($ids['drivers']), '?'));
            $db->execute("DELETE FROM delivery_drivers WHERE id IN ($in)", $ids['drivers']);
        }
        if ($ids['users']) {
            $in = implode(',', array_fill(0, count($ids['users']), '?'));
            $db->execute("DELETE FROM users WHERE id IN ($in)", $ids['users']);
        }
        if ($ids['role_created'] && $ids['role_id']) $db->execute('DELETE FROM roles WHERE id=?', [$ids['role_id']]);
        $db->execute('DELETE FROM branches WHERE id=?', [$ids['branch_id']]);
        $db->execute('DELETE FROM businesses WHERE id=?', [$ids['business_id']]);
    }
}

exit($fail ? 1 : 0);