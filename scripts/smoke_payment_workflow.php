<?php
/**
 * Payment workflow smoke tests (end-to-end over HTTP).
 *
 * Verifies the "payment initiation does NOT mean payment success" rule:
 *  - online orders start as pending_payment and never reach the kitchen or
 *    dispatch board until the backend verifies the payment with the provider;
 *  - verified payments confirm the order, create the kitchen/delivery records
 *    once (idempotent), and only then issue the delivery QR;
 *  - failed payments never confirm anything and stay recorded as failed;
 *  - reservation retries reuse the same pending reservation (no duplicates);
 *  - order retries via the `payment` endpoint never duplicate the order.
 *
 * Usage (from repo root, with a fake Chapa running):
 *   php -S 127.0.0.1:8796 -t scripts scripts/fake_chapa.php            # fake Chapa
 *   $env:CHAPA_SECRET="smoke"; $env:CHAPA_API_BASE="http://127.0.0.1:8796/v2"
 *   php -S 127.0.0.1:8795 -t .
 *   php scripts/smoke_payment_workflow.php http://127.0.0.1:8795
 * Exit code 0 = all green, 1 = failures.
 */
require __DIR__ . '/../app/bootstrap.php';

$base = rtrim($argv[1] ?? '', '/');
use App\Core\Database; // clarity only

$pass = 0; $fail = 0;
function ok(bool $cond, string $label): void {
    global $pass, $fail;
    if ($cond) { $pass++; echo "  PASS  $label\n"; }
    else       { $fail++; echo "  FAIL  $label\n"; }
}

function req(string $method, string $url, ?array $body = null): array {
    $ch = curl_init($url);
    $headers = ['Accept: application/json'];
    $opt = [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_HTTPHEADER => $headers];
    if ($method === 'POST') {
        $opt[CURLOPT_POST] = true;
        $opt[CURLOPT_HTTPHEADER] = ['Content-Type: application/json', 'Accept: application/json'];
        $opt[CURLOPT_POSTFIELDS] = json_encode($body ?? []);
    }
    curl_setopt_array($ch, $opt);
    $raw = (string) curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['code' => $code, 'json' => json_decode($raw, true) ?: []];
}

$db = $GLOBALS['db'];
$suffix = bin2hex(random_bytes(3));
$ids = ['business' => null, 'branch' => null, 'rooms' => [], 'orders' => [], 'reservations' => [], 'payments' => [], 'customers' => []];

try {
    $ids['business'] = (int) $db->insert("INSERT INTO businesses(name) VALUES (?)", ["PayBiz-$suffix"]);
    $ids['branch']   = (int) $db->insert("INSERT INTO branches(business_id, name) VALUES (?,?)", [$ids['business'], "PayBranch-$suffix"]);
    foreach ([['A', 1600.0], ['B', 1800.0]] as [$letter, $price]) {
        $rt = (int) $db->insert("INSERT INTO room_types(branch_id, name, price) VALUES (?,?,?)", [$ids['branch'], "RT$letter-$suffix", $price]);
        $ids['rooms'][] = (int) $db->insert("INSERT INTO rooms(branch_id, room_type_id, room_no, status) VALUES (?,?,?,?)",
            [$ids['branch'], $rt, "RM-$letter-$suffix", 'available']);
    }
    $days = [date('Y-m-d', strtotime('+10 days')), date('Y-m-d', strtotime('+12 days'))];
    $items = [['id' => 1, 'quantity' => 1, 'price' => 120]];

    /* ── 1. Cash dine-in is fulfilled immediately ── */
    $r = req('POST', "$base/public/api.php?action=public_order", [
        'order_type' => 'dine_in', 'branch_id' => $ids['branch'], 'payment' => 'cash',
        'total' => 120, 'subtotal' => 120, 'items' => $items,
    ]);
    $no = $r['json']['order_no'] ?? null;
    $o = $no ? $db->one("SELECT status FROM orders WHERE order_no=?", [$no]) : null;
    $k = $no ? (int) $db->one("SELECT COUNT(*) c FROM kitchen_orders ko JOIN orders o ON o.id=ko.order_id WHERE o.order_no=?", [$no])['c'] : 0;
    ok($no && ($r['json']['payment_status'] ?? '') === 'paid' && ($o['status'] ?? '') === 'confirmed' && $k === 1,
       "1. Cash dine-in is confirmed + reaches kitchen immediately (order $no)");
    if ($no) $ids['orders'][] = $no;

    /* ── 2. Online dine-in: held until verified, then confirmed once ── */
    $r = req('POST', "$base/public/api.php?action=public_order", [
        'order_type' => 'dine_in', 'branch_id' => $ids['branch'], 'payment' => 'chapa',
        'total' => 120, 'subtotal' => 120, 'items' => $items,
    ]);
    $no = $r['json']['order_no'] ?? null;
    $o = $no ? $db->one("SELECT status FROM orders WHERE order_no=?", [$no]) : null;
    $k = $no ? (int) $db->one("SELECT COUNT(*) c FROM kitchen_orders ko JOIN orders o ON o.id=ko.order_id WHERE o.order_no=?", [$no])['c'] : 0;
    ok($no && ($o['status'] ?? '') === 'pending_payment' && $k === 0
       && !empty($r['json']['payment']['checkout_url']) && ($r['json']['payment_status'] ?? '') === 'pending'
       && !empty($r['json']['pending_payment']),
       "2. Online dine-in starts as pending_payment; NOT sent to kitchen (order $no)");
    if ($no) $ids['orders'][] = $no;
    $v = req('POST', "$base/public/api.php?action=payment_verify", ['order_no' => $no]);
    $o = $no ? $db->one("SELECT status FROM orders WHERE order_no=?", [$no]) : null;
    $k = $no ? (int) $db->one("SELECT COUNT(*) c FROM kitchen_orders ko JOIN orders o ON o.id=ko.order_id WHERE o.order_no=?", [$no])['c'] : 0;
    ok(($v['json']['status'] ?? '') === 'paid' && ($o['status'] ?? '') === 'confirmed' && $k === 1,
       "3. Verified paid => order confirmed + kitchen created once");
    $v2 = req('POST', "$base/public/api.php?action=payment_verify", ['order_no' => $no]);
    $k2 = $no ? (int) $db->one("SELECT COUNT(*) c FROM kitchen_orders ko JOIN orders o ON o.id=ko.order_id WHERE o.order_no=?", [$no])['c'] : 0;
    ok(($v2['json']['status'] ?? '') === 'paid' && $k2 === 1,
       "4. Repeated verification is idempotent (still 1 kitchen record)");

    /* ── 5. Online delivery: delivery record + QR only after verification ── */
    $r = req('POST', "$base/public/api.php?action=public_order", [
        'order_type' => 'delivery', 'branch_id' => $ids['branch'], 'payment' => 'chapa',
        'total' => 550, 'subtotal' => 500, 'delivery_fee' => 50,
        'customer_name' => 'Pay Tester', 'phone' => '+2519' . substr($suffix, 0, 7), 'address' => "Addis $suffix",
        'items' => $items,
    ]);
    $no = $r['json']['order_no'] ?? null;
    $oid = $no ? (int) $db->one("SELECT id FROM orders WHERE order_no=?", [$no])['id'] : 0;
    $dPre = $oid ? (int) $db->one("SELECT COUNT(*) c FROM delivery_orders WHERE order_id=?", [$oid])['c'] : -1;
    $o = $no ? $db->one("SELECT status FROM orders WHERE order_no=?", [$no]) : null;
    ok($no && ($o['status'] ?? '') === 'pending_payment' && $dPre === 0,
       "5. Online delivery held; no dispatch record + no QR before payment ($no)");
    if ($no) $ids['orders'][] = $no;
    $v = req('POST', "$base/public/api.php?action=payment_verify", ['order_no' => $no]);
    $o = $no ? $db->one("SELECT status FROM orders WHERE order_no=?", [$no]) : null;
    $d = $oid ? (int) $db->one("SELECT COUNT(*) c FROM delivery_orders WHERE order_id=?", [$oid])['c'] : -1;
    $k = $oid ? (int) $db->one("SELECT COUNT(*) c FROM kitchen_orders WHERE order_id=?", [$oid])['c'] : -1;
    $token = (string) ($v['json']['delivery_token'] ?? '');
    $tokFromSvc = $oid ? \App\Services\DeliveryQrService::issueTokenIfPaid($db, $oid) : null;
    ok(($v['json']['status'] ?? '') === 'paid' && ($o['status'] ?? '') === 'confirmed' && $d === 1 && $k === 1 && $token !== '' && $tokFromSvc !== null,
       "6. Verified paid => delivery record + kitchen + delivery QR issued");
    $v2 = req('POST', "$base/public/api.php?action=payment_verify", ['order_no' => $no]);
    $d2 = $oid ? (int) $db->one("SELECT COUNT(*) c FROM delivery_orders WHERE order_id=?", [$oid])['c'] : -1;
    ok($d2 === 1 && (string) ($v2['json']['delivery_token'] ?? '') === $token,
       "7. Duplicate webhook: 1 delivery record, same QR token");

    /* ── 8. Failed payment never confirms the order ── */
    $r = req('POST', "$base/public/api.php?action=public_order", [
        'order_type' => 'dine_in', 'branch_id' => $ids['branch'], 'payment' => 'chapa',
        'total' => 95000, 'subtotal' => 95000, 'items' => $items,
    ]);
    $no = $r['json']['order_no'] ?? null;
    if ($no) $ids['orders'][] = $no;
    $v = req('POST', "$base/public/api.php?action=payment_verify", ['order_no' => $no]);
    $o = $no ? $db->one("SELECT status FROM orders WHERE order_no=?", [$no]) : null;
    $p = $no ? $db->one("SELECT p.status FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.order_no=? ORDER BY p.id DESC LIMIT 1", [$no])['status'] ?? null : null;
    ok((in_array($v['json']['status'] ?? '', ['cancelled', 'failed'], true))
       && ($o['status'] ?? '') === 'pending_payment' && $p === 'failed',
       "8. Failed payment: order stays unpaid (never confirmed), payment marked failed");
    $k = $oid = null;
    $k = $no ? (int) $db->one("SELECT COUNT(*) c FROM kitchen_orders ko JOIN orders o ON o.id=ko.order_id WHERE o.order_no=?", [$no])['c'] : 0;
    ok($k === 0, "8b. Failed payment never reaches the kitchen (0 kitchen records)");

    /* ── 9. Order retry via `payment` endpoint: same order, no duplicate ── */
    $oid = $no ? (int) $db->one("SELECT id FROM orders WHERE order_no=?", [$no])['id'] : 0;
    $rp = req('POST', "$base/public/api.php?action=payment", [
        'order_id' => $oid, 'gateway' => 'chapa', 'amount' => 95000, 'currency' => 'ETB',
    ]);
    $cnt = $no ? (int) $db->one("SELECT COUNT(*) c FROM orders WHERE order_no=?", [$no])['c'] : 0;
    ok(!empty($rp['json']['checkout_url']) && $cnt === 1 && (int) $db->one("SELECT COUNT(*) c FROM payments WHERE order_id=?", [$oid])['c'] >= 2,
       "9. Order retry re-uses the same order (no duplicate), new payment row");

    /* ── 9b. Cash reservation is settled on the spot (the "Pay at Hotel" option) ── */
    $r = req('POST', "$base/public/api.php?action=reserve", [
        'branch_id' => $ids['branch'], 'customer_name' => 'Res Cash', 'phone' => '+2515' . substr($suffix, 0, 7),
        'room_id' => $ids['rooms'][0], 'check_in' => $days[0], 'check_out' => $days[1], 'adults' => 1,
        'total' => 1600, 'payment' => 'cash',
    ]);
    $cashNo = $r['json']['reservation_no'] ?? null;
    if ($cashNo) $ids['reservations'][] = $cashNo;
    $cashRsid = $cashNo ? (int) $db->one("SELECT id FROM reservations WHERE reservation_no=?", [$cashNo])['id'] : 0;
    $cashPay = $cashRsid ? $db->one("SELECT status FROM payments WHERE reservation_id=? ORDER BY id DESC LIMIT 1", [$cashRsid]) : null;
    ok($r['code'] === 201 && $cashNo !== null
       && ($r['json']['payment_status'] ?? '') === 'paid'
       && ($cashPay['status'] ?? '') === 'paid',
       "9b. Cash reservation => 201, paid immediately, payment row written ($cashNo)");

    /* ── 10. Reservation paid: pending -> payment verified -> confirmed ── */
    $r = req('POST', "$base/public/api.php?action=reserve", [
        'branch_id' => $ids['branch'], 'customer_name' => 'Res Tester', 'phone' => '+2517' . substr($suffix, 0, 7),
        'room_id' => $ids['rooms'][0], 'check_in' => $days[0], 'check_out' => $days[1], 'adults' => 2,
        'total' => 3200, 'payment' => 'chapa',
    ]);
    $rsno1 = $r['json']['reservation_no'] ?? null;
    $rsid1 = $rsno1 ? (int) $db->one("SELECT id FROM reservations WHERE reservation_no=?", [$rsno1])['id'] : 0;
    ok($rsno1 !== null && ($r['json']['payment_status'] ?? '') === 'pending'
       && $db->one("SELECT status FROM reservations WHERE id=?", [$rsid1])['status'] === 'pending',
       "10. Reservation created as pending with a pending payment ($rsno1)");
    if ($rsno1) $ids['reservations'][] = $rsno1;
    $v = req('POST', "$base/public/api.php?action=payment_verify", ['reservation_no' => $rsno1]);
    $rs = $rsid1 ? $db->one("SELECT status FROM reservations WHERE id=?", [$rsid1]) : null;
    $room = $rsid1 ? $db->one("SELECT status FROM rooms WHERE id=?", [(int) $db->one("SELECT room_id FROM reservations WHERE id=?", [$rsid1])['room_id']]) : null;
    ok(($v['json']['status'] ?? '') === 'paid' && ($rs['status'] ?? '') === 'confirmed' && ($room['status'] ?? '') === 'occupied',
       "11. Paid reservation => CONFIRMED + room occupied");

    /* ── 12. Reservation failed stays pending + payment failed ── */
    $r = req('POST', "$base/public/api.php?action=reserve", [
        'branch_id' => $ids['branch'], 'customer_name' => 'Res Fail', 'phone' => '+2516' . substr($suffix, 0, 7),
        'room_id' => $ids['rooms'][1], 'check_in' => $days[0], 'check_out' => $days[1], 'adults' => 1,
        'total' => 95000, 'payment' => 'chapa',
    ]);
    $rsno2 = $r['json']['reservation_no'] ?? null;
    if ($rsno2) $ids['reservations'][] = $rsno2;
    $v = req('POST', "$base/public/api.php?action=payment_verify", ['reservation_no' => $rsno2]);
    $rs2 = $rsno2 ? $db->one("SELECT status FROM reservations WHERE reservation_no=?", [$rsno2]) : null;
    $p2 = $rsno2 ? $db->one("SELECT p.status FROM payments p JOIN reservations r ON r.id=p.reservation_id WHERE r.reservation_no=? ORDER BY p.id DESC LIMIT 1", [$rsno2])['status'] ?? null : null;
    ok((in_array($v['json']['status'] ?? '', ['cancelled', 'failed'], true))
       && ($rs2['status'] ?? '') === 'pending' && $p2 === 'failed',
       "12. Failed reservation: stays pending, payment failed, never confirmed ($rsno2)");

    /* ── 13. Reservation retry reuses the pending reservation (no duplicate) ── */
    $r = req('POST', "$base/public/api.php?action=reserve", [
        'branch_id' => $ids['branch'], 'customer_name' => 'Res Fail', 'phone' => '+2516' . substr($suffix, 0, 7),
        'room_id' => $ids['rooms'][1], 'check_in' => $days[0], 'check_out' => $days[1], 'adults' => 1,
        'total' => 2200, 'payment' => 'chapa',
    ]);
    $rsno3 = $r['json']['reservation_no'] ?? null;
    $cid = $db->one("SELECT id FROM customers WHERE phone=? LIMIT 1", ['+2516' . substr($suffix, 0, 7)])['id'] ?? null;
    $resCount = $cid ? (int) $db->one("SELECT COUNT(*) c FROM reservations WHERE customer_id=?", [$cid])['c'] : -1;
    ok($rsno3 === $rsno2 && $resCount === 1,
       "13. Retry after failure re-uses the SAME pending reservation (no duplicates)");
    if ($rsno3 !== $rsno2) { if ($rsno3) $ids['reservations'][] = $rsno3; }
    $v = req('POST', "$base/public/api.php?action=payment_verify", ['reservation_no' => $rsno3]);
    $rs3 = $rsno3 ? $db->one("SELECT status FROM reservations WHERE reservation_no=?", [$rsno3]) : null;
    ok(($v['json']['status'] ?? '') === 'paid' && ($rs3['status'] ?? '') === 'confirmed',
       "13b. Retried reservation can then be verified paid => confirmed");
} finally {
    // Cleanup all fixtures.
    foreach ($ids['payments'] as $pid) $db->execute("DELETE FROM payments WHERE id=?", [$pid]);
    foreach ($ids['orders'] as $orno) {
        $id = $db->one("SELECT id FROM orders WHERE order_no=?", [$orno]);
        if (!$id) continue;
        $id = (int) $id['id'];
        $db->execute("DELETE FROM delivery_orders WHERE order_id=?", [$id]);
        $db->execute("DELETE FROM kitchen_orders WHERE order_id=?", [$id]);
        $db->execute("DELETE FROM order_items WHERE order_id=?", [$id]);
        $db->execute("DELETE FROM payments WHERE order_id=?", [$id]);
        $db->execute("DELETE FROM orders WHERE id=?", [$id]);
    }
    foreach ($ids['reservations'] as $rsno) {
        $id = $db->one("SELECT id FROM reservations WHERE reservation_no=?", [$rsno]);
        if (!$id) continue;
        $id = (int) $id['id'];
        $db->execute("DELETE FROM payments WHERE reservation_id=?", [$id]);
        $db->execute("DELETE FROM reservations WHERE id=?", [$id]);
    }
    $db->execute("DELETE FROM customer_addresses WHERE customer_id IN (SELECT id FROM customers WHERE phone LIKE ?)", ['+2519' . substr($suffix, 0, 7)]);
    $db->execute("DELETE FROM customers WHERE phone LIKE ?", ['+2519' . substr($suffix, 0, 7)]);
    $db->execute("DELETE FROM customers WHERE phone LIKE ?", ['+2516' . substr($suffix, 0, 7)]);
    $db->execute("DELETE FROM customers WHERE phone LIKE ?", ['+2517' . substr($suffix, 0, 7)]);
    foreach ($ids['rooms'] as $rid) {
        $db->execute("DELETE FROM reservations WHERE room_id=?", [$rid]);
        $db->execute("DELETE FROM rooms WHERE id=?", [$rid]);
    }
    $db->execute("DELETE FROM room_types WHERE branch_id=?", [$ids['branch']]);
    $db->execute("DELETE FROM branches WHERE id=?", [$ids['branch']]);
    $db->execute("DELETE FROM businesses WHERE id=?", [$ids['business']]);
}

echo "\nTotals: passed=$pass failed=$fail\n";
exit($fail > 0 ? 1 : 0);