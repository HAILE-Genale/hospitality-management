<?php
/**
 * Setup check — is this installation correctly wired for its environment?
 *
 * Written for the person receiving the project, not for a developer. Run it
 * on any machine, in any environment, and it tells you in plain words what is
 * wrong and how to fix it.
 *
 *   php scripts/setup_check.php            # human readable
 *   php scripts/setup_check.php --json     # machine readable
 *
 * Exit code 0 = ready, 1 = something must be fixed first.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Run this from a terminal: php scripts/setup_check.php\n");
}

require __DIR__ . '/../app/bootstrap.php';

use App\Core\Config;
use App\Core\ConfigStatus;
use App\Services\PaymentService;

$asJson = in_array('--json', $argv, true);

$db = $GLOBALS['db'] ?? null;
$report = ConfigStatus::report($db instanceof App\Core\Database ? $db : null);

// Reachability of the gateway itself: can this server talk to Chapa at all?
$chapa = new App\Services\ChapaGateway();
$base = Config::get('chapa.api_base');
$secretConfigured = (string) Config::get('chapa.secret_key', '') !== '';
$chapaEnabled = (bool) Config::get('chapa.enabled', false);
if (!$secretConfigured) {
    $gatewayCheck = ['key' => 'chapa_connection', 'label' => 'Chapa connection', 'status' => 'warn',
        'detail' => 'Not attempted (cash-only; no Chapa secret configured)', 'fix' => 'Add CHAPA_SECRET only if you want to enable Chapa'];
} elseif (!$chapaEnabled) {
    $gatewayCheck = ['key' => 'chapa_connection', 'label' => 'Chapa connection', 'status' => 'warn',
        'detail' => 'Not attempted (Chapa is switched off)', 'fix' => 'Set CHAPA_ENABLED=true to enable Chapa'];
} elseif ($chapa->ping()) {
    $gatewayCheck = ['key' => 'chapa_connection', 'label' => 'Chapa connection', 'status' => 'ok',
        'detail' => 'Reachable at ' . $base, 'fix' => null];
} else {
    $gatewayCheck = ['key' => 'chapa_connection', 'label' => 'Chapa connection', 'status' => 'error',
        'detail' => 'Cannot reach ' . $base . ' from this server',
        'fix' => 'Allow outbound HTTPS from the server, or correct CHAPA_API_BASE'];
}
$report['checks'][] = $gatewayCheck;

// Recompute the verdict now that the live check is part of the list.
$statuses = array_column($report['checks'], 'status');
$report['ok'] = !in_array('error', $statuses, true);
$report['summary'] = $report['ok']
    ? (in_array('warn', $statuses, true) ? 'Ready, with warnings' : 'Ready')
    : 'Not ready — fix the errors below';

$report['gateways'] = PaymentService::publicConfig()['gateways'] ?? [];

if ($asJson) {
    echo json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), "\n";
    exit($report['ok'] ? 0 : 1);
}

$icon = ['ok' => '[ ok ]', 'warn' => '[warn]', 'error' => '[FAIL]'];
$colour = ['ok' => "\033[32m", 'warn' => "\033[33m", 'error' => "\033[31m"];
$reset = "\033[0m";
$tty = function_exists('posix_isatty') ? @posix_isatty(STDOUT) : false;

echo "\n";
echo "  HOSPITALITY MANAGEMENT — SETUP CHECK\n";
echo "  " . str_repeat('=', 46) . "\n\n";

foreach ($report['checks'] as $check) {
    $status = $check['status'];
    $line = '  ' . ($tty ? $colour[$status] . $icon[$status] . $reset : $icon[$status])
        . '  ' . str_pad($check['label'], 22) . ' ' . $check['detail'] . "\n";
    echo $line;
    if (!empty($check['fix']) && $status !== 'ok') {
        echo '         -> ' . $check['fix'] . "\n";
    }
}

echo "\n";
$headline = ($tty ? ($report['ok'] ? $colour['ok'] : $colour['error']) : '') . '  ' . $report['summary'] . ($tty ? $reset : '') . "\n";
echo $headline . "\n";

if (Config::get('chapa.mode') === 'test') {
    echo "\n  Sandbox keys are in use — no real money moves.\n";
    echo "  To go live: paste your LIVE keys from dashboard.chapa.co into\n";
    echo "  CHAPA_SECRET and CHAPA_PUBLIC_KEY in .env, then re-run this check.\n";
}

echo "\n  Browsers and phones can pay once Chapa is configured.\n";
echo "  Quick test: open the menu, add an item, choose an online payment\n";
echo "  method and pay with 0900123456 (sandbox only).\n\n";

exit($report['ok'] ? 0 : 1);
