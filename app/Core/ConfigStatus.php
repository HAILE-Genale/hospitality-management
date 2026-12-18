<?php
/**
 * Environment diagnostics.
 *
 * Answers one question for whoever receives the project: "is this
 * installation correctly wired for the environment it is running in?"
 *
 * Used by three entry points so there is a single definition of "correct":
 *   - `php scripts/setup_check.php`   (terminal, for the person deploying)
 *   - `GET /api.php?action=payment_health`  (admin UI)
 *   - `Config::health()` from PHP
 */

namespace App\Core;

final class ConfigStatus
{
    /**
     * @return array{
     *   ok: bool,
     *   environment: string,
     *   summary: string,
     *   checks: array<int,array{key:string,label:string,status:string,detail:string,fix:?string}>
     * }
     */
    public static function report(?Database $db = null): array
    {
        $checks = [];

        $root = Config::rootDir();
        $envFile = $root !== '' ? $root . DIRECTORY_SEPARATOR . '.env' : '';

        $checks[] = self::phpVersionCheck();

        $checks[] = self::check(
            'env_file',
            '.env file',
            is_file($envFile) ? 'ok' : 'error',
            is_file($envFile) ? 'Found' : 'No .env found in the project root',
            'Copy .env.example to .env and fill in your values'
        );

        $checks[] = self::check(
            'app_url',
            'APP_URL',
            Config::get('app.url') !== '' ? 'ok' : 'warn',
            Config::get('app.url') !== '' ? (string) Config::get('app.url') : 'Not set (falls back to the current request)',
            'Set APP_URL to the public address of this site, e.g. https://bookings.hotel.com'
        );

        $https = str_starts_with((string) Config::get('app.url'), 'https://')
            || (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
        $checks[] = self::check(
            'https',
            'HTTPS',
            $https ? 'ok' : 'warn',
            $https ? 'Enabled' : 'Not enabled — payment providers require HTTPS in live mode',
            'Serve the site over HTTPS and set APP_URL to the https:// address'
        );

        // ---- Database -----------------------------------------------------
        if ($db instanceof Database) {
            try {
                $name = $db->one('SELECT DATABASE() n')['n'] ?? '';
                $checks[] = self::check('database', 'Database', 'ok', 'Connected to "' . $name . '"');
            } catch (\Throwable $e) {
                $checks[] = self::check('database', 'Database', 'error', $e->getMessage(), 'Check DB_HOST / DB_NAME / DB_USER / DB_PASS');
            }
        } else {
            $checks[] = self::check('database', 'Database', 'warn', 'Not verified (no connection supplied)');
        }

        // ---- Payments master switch ---------------------------------------
        $checks[] = self::check(
            'payments_enabled',
            'Payments',
            Config::get('payments.enabled') ? 'ok' : 'warn',
            Config::get('payments.enabled')
                ? 'Online payments are enabled'
                : 'Online payments are switched off (PAYMENTS_ENABLED=false)',
            'Set PAYMENTS_ENABLED=true to accept online payments'
        );

        // ---- Chapa --------------------------------------------------------
        $secret = (string) Config::get('chapa.secret_key', '');
        $public = (string) Config::get('chapa.public_key', '');
        $mode   = (string) Config::get('chapa.mode', 'live');
        $env    = (string) Config::get('app.env', 'local');
        $paymentsEnabled = (bool) Config::get('payments.enabled', true);
        $chapaEnabled = (bool) Config::get('chapa.enabled', false);
        $secretConfigured = $secret !== '';

        if ($secretConfigured && $chapaEnabled) {
            $checks[] = self::check('chapa_enabled', 'Chapa gateway', 'ok', 'Enabled');
        } elseif ($secretConfigured) {
            $checks[] = self::check(
                'chapa_enabled',
                'Chapa gateway',
                'warn',
                'CHAPA_ENABLED=false — Chapa is switched off',
                'Set CHAPA_ENABLED=true to offer Chapa at checkout'
            );
        } elseif ($paymentsEnabled) {
            $checks[] = self::check(
                'chapa_enabled',
                'Chapa gateway',
                'warn',
                'CHAPA_SECRET is empty — online payments are unavailable; cash-only checkout remains active',
                'Add CHAPA_SECRET to enable Chapa, or leave it blank for cash-only'
            );
        } else {
            $checks[] = self::check(
                'chapa_enabled',
                'Chapa gateway',
                'warn',
                'CHAPA_SECRET is empty — online payments are already switched off',
                'No action needed for cash-only'
            );
        }

        if (!$secretConfigured) {
            $checks[] = self::check(
                'chapa_mode',
                'Chapa mode',
                'warn',
                'Not applicable — no Chapa secret configured'
            );
        } elseif ($mode === 'test') {
            $checks[] = self::check(
                'chapa_mode',
                'Chapa mode',
                'warn',
                'TEST mode — no real money moves (sandbox keys detected)',
                'For go-live, replace the sandbox keys with the live keys from your Chapa dashboard'
            );
        } else {
            $checks[] = self::check('chapa_mode', 'Chapa mode', 'ok', 'LIVE mode — real charges');
        }

        if ($env === 'production' && $secretConfigured && $chapaEnabled && $mode === 'test') {
            $checks[] = self::check(
                'chapa_prod_test_keys',
                'Production safety',
                'error',
                'APP_ENV=production but Chapa is still using TEST keys',
                'Swap in the live CHAPA_SECRET / CHAPA_PUBLIC_KEY before taking real bookings'
            );
        }

        if (!$secretConfigured) {
            $checks[] = self::check(
                'chapa_public_key',
                'Chapa public key',
                'warn',
                'Not needed until Chapa is configured'
            );
        } elseif ($public !== '') {
            $checks[] = self::check('chapa_public_key', 'Chapa public key', 'ok', 'Set');
        } else {
            $checks[] = self::check(
                'chapa_public_key',
                'Chapa public key',
                'warn',
                'CHAPA_PUBLIC_KEY is empty (only needed for Chapa.js / mobile wallets)',
                'Copy the public key from the same Chapa dashboard page'
            );
        }

        $base = (string) Config::get('chapa.api_base', '');
        $checks[] = self::check(
            'chapa_api',
            'Chapa API',
            'ok',
            strtoupper((string) Config::get('chapa.api_version', 'v1')) . ' — ' . $base
        );

        // ---- Result -------------------------------------------------------
        $hasError = false;
        foreach ($checks as $c) {
            if ($c['status'] === 'error') { $hasError = true; break; }
        }
        $hasWarn = false;
        foreach ($checks as $c) {
            if ($c['status'] === 'warn') { $hasWarn = true; break; }
        }

        return [
            'ok'          => !$hasError,
            'environment' => $env,
            'summary'     => $hasError
                ? 'Not ready — fix the errors below'
                : ($hasWarn ? 'Ready, with warnings' : 'Ready'),
            'checks'      => $checks,
        ];
    }

    private static function phpVersionCheck(): array
    {
        $version = PHP_VERSION;
        $minSafe = [
            '8.2' => '8.2.37',
            '8.3' => '8.3.38',
            '8.4' => '8.4.29',
            '8.5' => '8.5.14',
            '8.6' => '8.6.1',
        ];
        $branch = implode('.', array_slice(explode('.', $version), 0, 2));

        if (version_compare($version, '8.2.0', '<')) {
            return self::check(
                'php_version',
                'PHP version',
                'error',
                $version . ' (end of life / missing Dec 2026 security fixes)',
                'Upgrade to a supported, patched PHP release (8.2.37+, 8.3.38+, 8.4.29+, 8.5.14+, or 8.6.1+)'
            );
        }

        $required = $minSafe[$branch] ?? null;
        if ($required === null) {
            return self::check('php_version', 'PHP version', 'ok', $version . ' (branch not in advisory table; verify against php.net)');
        }

        if (version_compare($version, $required, '<')) {
            return self::check(
                'php_version',
                'PHP version',
                'error',
                $version . ' is vulnerable (needs >= ' . $required . ')',
                'Upgrade PHP to ' . $required . '+ immediately (Dec 2026 critical RCE/security fixes)'
            );
        }

        return self::check('php_version', 'PHP version', 'ok', $version . ' (patched for Dec 2026 advisories)');
    }

    /**
     * @return array{key:string,label:string,status:string,detail:string,fix:?string}
     */
    private static function check(string $key, string $label, string $status, string $detail, ?string $fix = null): array
    {
        return compact('key', 'label', 'status', 'detail', 'fix');
    }
}
