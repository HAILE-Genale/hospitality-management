<?php
require __DIR__ . '/../app/bootstrap.php';

$base = rtrim($argv[1] ?? '', '/');
use App\Core\Database; // no-op, just for clarity

function post(string $url, array $body): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($body),
    ]);
    $raw = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['code' => $code, 'json' => json_decode((string) $raw, true) ?: []];
}

$db = $GLOBALS['db'];
$items = [['id' => 1, 'quantity' => 1, 'price' => 120]];

// Case 1: dine-in + matching table (T1) -> table_id resolved, no customer info needed.
$r = post("$base/public/api.php?action=public_order", [
    'order_type' => 'dine_in', 'branch_id' => 1, 'payment' => 'cash',
    'table' => 'T1', 'total' => 120, 'subtotal' => 120, 'items' => $items,
]);
$no1 = $r['json']['order_no'] ?? null;
echo "dine-in placed (no name/phone): HTTP {$r['code']} order_no=$no1\n";
$o1 = $no1 ? $db->one('SELECT table_id, customer_id, notes FROM orders WHERE order_no=?', [$no1]) : null;
$t1 = $o1 ? $db->one('SELECT name FROM dining_tables WHERE id=?', [$o1['table_id']]) : null;
echo ($o1 && $o1['table_id'] && $t1['name'] === 'T1' && $o1['customer_id'] === null) ? "PASS table resolved customer " : "FAIL table/customer: ";

// Case 2: dine-in + unknown table -> falls back to notes.
$r2 = post("$base/public/api.php?action=public_order", [
    'order_type' => 'dine_in', 'branch_id' => 1, 'payment' => 'cash',
    'table' => 'Z99', 'total' => 120, 'subtotal' => 120, 'items' => $items,
]);
$no2 = $r2['json']['order_no'] ?? null;
echo "dine-in unknown table: order_no=$no2\n";
$o2 = $no2 ? $db->one('SELECT table_id, notes FROM orders WHERE order_no=?', [$no2]) : null;
echo ($o2 && $o2['table_id'] === null && str_contains((string) $o2['notes'], 'Z99')) ? "PASS unknown table in notes\n" : "FAIL unknown table notes: ";

// Cleanup test orders.
if ($no1) { $db->execute('DELETE FROM payments WHERE order_id=(SELECT id FROM orders WHERE order_no=?)', [$no1]); $db->execute('DELETE FROM delivery_orders WHERE order_id=(SELECT id FROM orders WHERE order_no=?)', [$no1]); $db->execute('DELETE FROM kitchen_orders WHERE order_id=(SELECT id FROM orders WHERE order_no=?)', [$no1]); $db->execute('DELETE FROM order_items WHERE order_id=(SELECT id FROM orders WHERE order_no=?)', [$no1]); $db->execute('DELETE FROM orders WHERE order_no=?', [$no1]); }
if ($no2) { $db->execute('DELETE FROM payments WHERE order_id=(SELECT id FROM orders WHERE order_no=?)', [$no2]); $db->execute('DELETE FROM delivery_orders WHERE order_id=(SELECT id FROM orders WHERE order_no=?)', [$no2]); $db->execute('DELETE FROM kitchen_orders WHERE order_id=(SELECT id FROM orders WHERE order_no=?)', [$no2]); $db->execute('DELETE FROM order_items WHERE order_id=(SELECT id FROM orders WHERE order_no=?)', [$no2]); $db->execute('DELETE FROM orders WHERE order_no=?', [$no2]); }
echo "done\n";