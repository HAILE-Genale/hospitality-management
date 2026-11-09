<?php
/**
 * Local fake Chapa API for end-to-end payment smoke tests.
 *
 * Run with:  php -S 127.0.0.1:PORT scripts/fake_chapa.php
 * Then point the app at it, e.g. in .env:
 *     CHAPA_SECRET=CHASECK_TEST_fake
 *     CHAPA_API_BASE=http://127.0.0.1:8796/v1     (or /v2)
 *
 * Both API versions are implemented, because the app supports both and the
 * smoke test must exercise whichever one .env selects:
 *
 *   v1  POST /v1/transaction/initialize        (form-encoded)
 *       GET  /v1/transaction/verify/{tx_ref}
 *   v2  POST /v2/payments/hosted                (JSON)
 *       GET  /v2/payments/{ref}/verify
 *       GET  /v2/wallets
 *
 * Behaviour: verification reports success unless the reference contains
 * "FAILMARK". Amounts 90000-99999 on initiation deliberately produce a
 * FAILMARK reference, so both the paid and the failed paths can be exercised
 * without touching the real Chapa.
 */

$path = rtrim(strtok($_SERVER['REQUEST_URI'] ?? '/', '?') ?: '/', '/');
$raw = (string) file_get_contents('php://input');
$json = json_decode($raw, true) ?: [];

/** v1 posts form-encoded; v2 posts JSON. Read whichever arrived. */
function fakeInput(string $raw, array $json): array {
    $form = [];
    parse_str($raw, $form);
    $merged = array_merge($form, $json);
    if (isset($merged['meta']) && is_string($merged['meta'])) {
        $decoded = json_decode($merged['meta'], true);
        if (is_array($decoded)) $merged['meta'] = $decoded;
    }
    return $merged;
}
$body = fakeInput($raw, $json);

function fakeSend(array $payload, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($payload);
    exit;
}

/**
 * Transaction store, so verification remembers what initiation decided.
 *
 * A real provider persists the transaction; the fake has to as well, because
 * v1 verification is keyed by the merchant's own tx_ref and carries no hint
 * about how the payment ended. Backed by a temp file because PHP's built-in
 * server does not keep state between requests.
 */
function fakeStore(?array $put = null, ?string $get = null): ?array {
    $file = sys_get_temp_dir() . '/fake_chapa_txn.json';
    $all = [];
    if (is_file($file)) {
        $decoded = json_decode((string) file_get_contents($file), true);
        if (is_array($decoded)) $all = $decoded;
    }
    if ($put !== null) {
        $all[$put['tx_ref']] = $put;
        file_put_contents($file, json_encode($all));
    }
    if ($get !== null) {
        return $all[$get] ?? null;
    }
    return null;
}

$wallets = [
    ['code' => 'telebirr',  'name' => 'Telebirr',     'slug' => 'telebirr',  'logo' => 'https://www.chapa.co/assets/images/wallets/telebirr.png'],
    ['code' => 'cbebirr',   'name' => 'CBE Birr',     'slug' => 'cbebirr',   'logo' => 'https://www.chapa.co/assets/images/wallets/cbe.png'],
    ['code' => 'awashbirr', 'name' => 'Awash Birr',   'slug' => 'awashbirr', 'logo' => 'https://www.chapa.co/assets/images/wallets/awash.png'],
    ['code' => 'amole',     'name' => 'Amole',        'slug' => 'amole',     'logo' => 'https://www.chapa.co/assets/images/wallets/amole.png'],
    ['code' => 'ebirr',     'name' => 'eBirr',        'slug' => 'ebirr',     'logo' => 'https://www.chapa.co/assets/images/wallets/ebirr.png'],
    ['code' => 'bank',      'name' => 'Bank Transfer','slug' => 'bank',      'logo' => 'https://www.chapa.co/assets/images/wallets/bank.png'],
    ['code' => 'card',      'name' => 'Card',         'slug' => 'card',      'logo' => 'https://www.chapa.co/assets/images/wallets/card.png'],
    ['code' => 'mpesa',     'name' => 'M-PESA',       'slug' => 'mpesa',     'logo' => 'https://www.chapa.co/assets/images/wallets/mpesa.png'],
];

/** Shared reference derivation for both versions. */
function fakeReference(float $amount, string $merchant): array {
    $isFail = $amount >= 90000 && $amount <= 99999;
    $reference = $isFail
        ? 'CHAPA-ORD-FAILMARK-' . substr(md5($merchant), 0, 8)
        : 'CHAPA-' . substr(md5($merchant), 0, 16);
    return [$isFail, $reference];
}

// ---------------------------------------------------------------- v1
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $path === '/v1/transaction/initialize') {
    $amount  = (float) ($body['amount'] ?? 0);
    $txRef   = (string) ($body['tx_ref'] ?? 'faker-' . bin2hex(random_bytes(3)));
    [$isFail, $reference] = fakeReference($amount, $txRef);
    // v1 verifies by tx_ref, so the outcome has to be remembered under it.
    fakeStore(['tx_ref' => $txRef, 'status' => $isFail ? 'failed' : 'success', 'amount' => $amount]);
    fakeSend(['message' => 'Payment initialized', 'status' => 'success', 'data' => [
        'checkout_url' => 'https://fake-chapa.local/checkout/' . $reference,
        'tx_ref'       => $txRef,
        'reference'    => $reference,
    ]]);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && preg_match('#^/v1/transaction/verify/(.+)$#', $path, $m)) {
    $txRef = $m[1];
    $txn = fakeStore(null, $txRef);
    $isFail = $txn ? ($txn['status'] ?? '') === 'failed' : str_contains($txRef, 'FAILMARK');
    fakeSend(['message' => 'Payment details', 'status' => 'success', 'data' => [
        'first_name'  => 'Test',
        'last_name'   => 'Customer',
        'email'       => 'test@example.com',
        'phone_number'=> '0900123456',
        'status'      => $isFail ? 'failed' : 'success',
        'tx_ref'      => $txRef,
        'amount'      => '100.00',
        'currency'    => 'ETB',
    ]]);
}

// ---------------------------------------------------------------- v2
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $path === '/v2/payments/hosted') {
    $amount  = (float) ($body['amount'] ?? 0);
    $txRef   = (string) ($body['tx_ref'] ?? 'faker-' . bin2hex(random_bytes(3)));
    [$isFail, $reference] = fakeReference($amount, $txRef);
    fakeStore(['tx_ref' => $reference, 'status' => $isFail ? 'failed' : 'success', 'amount' => $amount]);
    fakeSend(['message' => 'Hosted Checkout initiated', 'status' => 'success', 'data' => [
        'checkout_url' => 'https://fake-chapa.local/checkout/' . $reference,
        'reference'    => $reference,
        'tx_ref'       => $txRef,
    ]]);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $path === '/v2/wallets') {
    fakeSend(['message' => 'Wallets', 'status' => 'success', 'data' => $wallets]);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && preg_match('#^/v2/payments/([A-Za-z0-9_\-]+)(?:/verify)?$#', $path, $m)) {
    $ref = $m[1];
    $isFail = str_contains($ref, 'FAILMARK');
    fakeSend(['message' => 'OK', 'status' => 'success', 'data' => [
        'status'            => $isFail ? 'failed' : 'success',
        'reference'         => $ref,
        'merchant_reference'=> $ref,
        'amount'            => 100.0,
        'currency'          => 'ETB',
    ]]);
}

fakeSend(['message' => 'Not found', 'status' => 'error'], 404);
