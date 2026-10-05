<?php
namespace App\Core;

/**
 * Single entry point for every environment-driven value in the app.
 *
 * The whole point of this class is handover: whoever receives the project
 * should only ever have to edit `.env` — never PHP. Everything the payment
 * stack needs (API base, key pair, live/test mode, callback URLs, fallback
 * wallets) is derived here once and consumed everywhere else through
 * `Config::get('chapa.…')`.
 *
 * Reading config:      Config::get('chapa.mode')
 * Reading env directly (discouraged): Config::env('CHAPA_SECRET')
 */
final class Config
{
    /** @var array<string,mixed> */
    private static array $data = [];
    private static bool $loaded = false;
    private static string $rootDir = '';

    /**
     * Load `.env` + `config/config.php` into memory. Safe to call twice.
     *
     * @return array<string,mixed>
     */
    public static function load(string $rootDir): array
    {
        if (self::$loaded) {
            return self::$data;
        }

        $envFile = rtrim($rootDir, '/\\') . DIRECTORY_SEPARATOR . '.env';
        if (function_exists('load_env')) {
            load_env($rootDir);
        }

        $configFile = rtrim($rootDir, '/\\') . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . 'config.php';
        $data = is_file($configFile) ? (array) require $configFile : [];

        self::$rootDir = rtrim($rootDir, '/\\');
        self::$data = self::normalise($data, $envFile);
        self::$loaded = true;

        return self::$data;
    }

    /** Absolute path of the project root (the folder holding `.env`). */
    public static function rootDir(): string
    {
        return self::$rootDir;
    }

    /** Replace the in-memory config (used by tests and CLI tooling). */
    public static function set(array $data): void
    {
        self::$data = $data;
        self::$loaded = true;
    }

    /** @return array<string,mixed> */
    public static function all(): array
    {
        return self::$data;
    }

    /**
     * Dot-path read, e.g. Config::get('chapa.secret_key').
     * Returns $default when any segment is missing.
     */
    public static function get(string $path, mixed $default = null): mixed
    {
        $node = self::$data;
        foreach (explode('.', $path) as $segment) {
            if (!is_array($node) || !array_key_exists($segment, $node)) {
                return $default;
            }
            $node = $node[$segment];
        }
        return $node;
    }

    /** Raw environment variable read (already `.env`-aware). */
    public static function env(string $key, ?string $default = null): ?string
    {
        $value = getenv($key);
        if ($value === false || trim($value) === '') {
            return $default;
        }
        return trim($value);
    }

    public static function bool(string $path, bool $default = false): bool
    {
        $value = self::get($path);
        if ($value === null || $value === '') {
            return $default;
        }
        return in_array(strtolower((string) $value), ['1', 'true', 'yes', 'on'], true);
    }

    /** True when the deployment is meant to be internet-facing. */
    public static function isProduction(): bool
    {
        return self::get('app.env') === 'production';
    }

    /**
     * Base URL of this installation, no trailing slash.
     * Falls back to the current request so a forgotten APP_URL still works.
     */
    public static function baseUrl(): string
    {
        $configured = trim((string) self::get('app.url', ''));
        if ($configured !== '') {
            return rtrim($configured, '/');
        }
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
        $host  = $_SERVER['HTTP_HOST'] ?? ($_SERVER['SERVER_NAME'] ?? 'localhost');
        $base  = self::get('app.base_path', '');
        return ($https ? 'https' : 'http') . '://' . $host . rtrim((string) $base, '/');
    }

    /**
     * Builds the derived view of the config. Kept in one place so the rules
     * ("test keys => test mode", "APP_URL => callback URL") are auditable.
     */
    private static function normalise(array $data, string $envFile): array
    {
        $data['app'] = (array) ($data['app'] ?? []);
        $data['app']['env']  = strtolower(trim((string) ($data['app']['env'] ?? 'local'))) ?: 'local';
        $data['app']['name'] = (string) ($data['app']['name'] ?? 'Hospitality Management');
        $data['app']['debug'] = filter_var($data['app']['debug'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $data['app']['url'] = rtrim(trim((string) ($data['app']['url'] ?? '')), '/');
        $data['app']['env_file_present'] = is_file($envFile);

        // Folder the app is served from. Derived from APP_URL so the common
        // case (site lives in a sub-directory) needs no second setting.
        $basePath = trim((string) ($data['app']['base_path'] ?? ''), '/');
        if ($basePath === '' && $data['app']['url'] !== '') {
            $path = (string) (parse_url($data['app']['url'], PHP_URL_PATH) ?? '');
            $basePath = trim($path, '/');
        }
        $data['app']['base_path'] = '/' . $basePath;

        $data['currency'] = strtoupper(trim((string) ($data['currency'] ?? 'ETB'))) ?: 'ETB';

        $data['payments'] = (array) ($data['payments'] ?? []);
        $data['payments']['enabled'] = filter_var($data['payments']['enabled'] ?? true, FILTER_VALIDATE_BOOLEAN);
        $data['payments']['default_gateway'] = strtolower(trim((string) ($data['payments']['default_gateway'] ?? 'cash'))) ?: 'cash';
        $data['payments']['cash_enabled'] = filter_var($data['payments']['cash_enabled'] ?? true, FILTER_VALIDATE_BOOLEAN);

        $chapa = (array) ($data['chapa'] ?? []);
        $secret = trim((string) ($chapa['secret_key'] ?? ''));
        $public = trim((string) ($chapa['public_key'] ?? ''));

        // Chapa prefixes sandbox credentials with _TEST-. Trusting the key
        // itself (instead of a separate flag) means the company can never
        // "go live" while still holding test keys.
        $keysLookTest = str_starts_with($secret, 'CHASECK_TEST-')
            || str_starts_with($public, 'CHAPUBK_TEST-')
            || str_starts_with($secret, 'CHASECK_TEST')
            || str_starts_with($public, 'CHAPUBK_TEST');
        $declared = strtolower(trim((string) ($chapa['mode'] ?? '')));
        $chapa['mode'] = in_array($declared, ['test', 'live'], true) ? $declared : ($keysLookTest ? 'test' : 'live');
        $chapa['keys_are_test'] = $keysLookTest;

        $version = strtolower(trim((string) ($chapa['api_version'] ?? '')));
        if (!in_array($version, ['v1', 'v2'], true)) {
            // Infer from an explicitly configured base URL, else default to v1
            // which every Chapa account (sandbox and live) supports today.
            $base = strtolower(trim((string) ($chapa['api_base'] ?? '')));
            $version = str_contains($base, '/v2') ? 'v2' : 'v1';
        }
        $chapa['api_version'] = $version;

        $defaultBases = [
            'v1' => 'https://api.chapa.co/v1',
            'v2' => 'https://api.chapa.global/v2',
        ];
        $chapa['api_base'] = rtrim(trim((string) ($chapa['api_base'] ?? '')) ?: $defaultBases[$version], '/');

        $chapa['secret_key']  = $secret;
        $chapa['public_key']  = $public;
        $chapa['encryption_key'] = trim((string) ($chapa['encryption_key'] ?? ''));
        $chapa['currency'] = strtoupper(trim((string) ($chapa['currency'] ?? ''))) ?: $data['currency'];
        $chapa['enabled'] = $secret !== '' && filter_var($chapa['enabled'] ?? true, FILTER_VALIDATE_BOOLEAN);
        $chapa['timeout'] = max(3, (int) ($chapa['timeout'] ?? 25));
        $chapa['test_phone'] = trim((string) ($chapa['test_phone'] ?? ''));
        $chapa['test_password'] = trim((string) ($chapa['test_password'] ?? ''));
        $chapa['wallets'] = is_array($chapa['wallets'] ?? null) ? $chapa['wallets'] : [];

        // Owner-controlled return/callback URLs. The API layer falls back to
        // these whenever the browser does not supply its own.
        $chapa['return_url']   = trim((string) ($chapa['return_url'] ?? ''));
        $chapa['callback_url'] = trim((string) ($chapa['callback_url'] ?? ''));

        $data['chapa'] = $chapa;

        return $data;
    }
}
