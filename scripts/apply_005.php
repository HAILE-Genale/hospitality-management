<?php
require __DIR__ . '/../app/bootstrap.php';
$handle = fopen(__DIR__ . '/../database/migrations/005_delivery_qr_verification.sql', 'r');
$stmt = '';
while (($line = fgets($handle)) !== false) {
    $t = trim($line);
    if ($t === '' || str_starts_with($t, '--')) continue;
    $stmt .= $line;
    if (substr(rtrim($line), -1) === ';') {
        try { $db->execute($stmt); }
        catch (Throwable $e) { echo '[migration] ', $e->getMessage(), PHP_EOL; }
        $stmt = '';
    }
}
fclose($handle);
foreach ($db->all('SHOW COLUMNS FROM delivery_orders') as $c) {
    if (in_array($c['Field'], ['verify_token', 'verify_issued_at', 'delivered_by'], true)) {
        echo $c['Field'], ' : ', $c['Type'], PHP_EOL;
    }
}