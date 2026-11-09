<?php
require __DIR__ . '/../app/bootstrap.php';
$handle = fopen(__DIR__ . '/../database/migrations/006_pending_payment_status.sql', 'r');
$stmt = '';
while (($line = fgets($handle)) !== false) {
    $t = trim($line);
    if ($t === '' || str_starts_with($t, '--')) continue;
    $stmt .= $line;
    if (substr(rtrim($line), -1) === ';') {
        try { $db->execute($stmt); echo '[migration ok] ', PHP_EOL; }
        catch (Throwable $e) { echo '[migration] ', $e->getMessage(), PHP_EOL; }
        $stmt = '';
    }
}
fclose($handle);