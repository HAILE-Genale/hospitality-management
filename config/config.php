<?php
/**
 * Application configuration — the single place where environment variables
 * are translated into a usable shape.
 *
 * Handover rule: this file is NOT meant to be edited by the client. Every
 * value comes from `.env` (copy `.env.example` and fill it in). Anything
 * derived — live vs test mode, API base URL, callback URLs — is computed in
 * App\Core\Config so the two can never drift apart.
 */

return [
    'app' => [
        'name'     => getenv('APP_NAME') ?: 'Hospitality Management',
        // local | staging | production — drives error visibility only.
        'env'      => getenv('APP_ENV') ?: 'local',
        'debug'    => filter_var(getenv('APP_DEBUG') ?: 'false', FILTER_VALIDATE_BOOLEAN),
        // Public base URL of the installation, no trailing slash.
        // Example: https://bookings.hotel.com
        'url'      => rtrim((string) (getenv('APP_URL') ?: ''), '/'),
        // Sub-folder the app lives in, e.g. /hospitality-management/public
        'base_path'=> getenv('APP_BASE_PATH') ?: '/',
    ],

    'db' => [
        'host'    => getenv('DB_HOST') ?: '127.0.0.1',
        'port'    => getenv('DB_PORT') ?: '3306',
        'name'    => getenv('DB_NAME') ?: 'hospitality',
        'user'    => getenv('DB_USER') ?: 'root',
        'pass'    => getenv('DB_PASS') ?: '',
        'charset' => 'utf8mb4',
    ],

    'currency' => getenv('APP_CURRENCY') ?: 'ETB',

    'payments' => [
        // Master switch. When false the UI only offers cash / pay-at-hotel
        // and every online gateway is refused server-side.
        'enabled'          => filter_var(getenv('PAYMENTS_ENABLED') ?: 'true', FILTER_VALIDATE_BOOLEAN),
        'default_gateway'  => getenv('PAYMENT_DEFAULT_GATEWAY') ?: 'cash',
        'cash_enabled'     => filter_var(getenv('PAYMENT_CASH_ENABLED') ?: 'true', FILTER_VALIDATE_BOOLEAN),
    ],

    'chapa' => [
        'enabled'      => filter_var(getenv('CHAPA_ENABLED') ?: 'true', FILTER_VALIDATE_BOOLEAN),
        // Leave blank and Config derives it from the key prefix
        // (CHASECK_TEST-* => test, CHASECK-* => live).
        'mode'         => getenv('CHAPA_MODE') ?: '',
        // v1 | v2. Leave blank to infer from CHAPA_API_BASE, else v1.
        'api_version'  => getenv('CHAPA_API_VERSION') ?: '',
        'api_base'     => getenv('CHAPA_API_BASE') ?: '',
        'public_key'   => getenv('CHAPA_PUBLIC_KEY') ?: '',
        'secret_key'   => getenv('CHAPA_SECRET') ?: '',
        'encryption_key' => getenv('CHAPA_ENCRYPTION_KEY') ?: '',
        'currency'     => getenv('CHAPA_CURRENCY') ?: '',
        'timeout'      => (int) (getenv('CHAPA_TIMEOUT') ?: 25),
        // Test credentials for Chapa's sandbox. Never used in live mode.
        'test_phone'   => getenv('CHAPA_TEST_PHONE') ?: '',
        'test_password'=> getenv('CHAPA_TEST_PASSWORD') ?: '',
        // Optional overrides. When blank the API derives them from APP_URL.
        'return_url'   => getenv('CHAPA_RETURN_URL') ?: '',
        'callback_url' => getenv('CHAPA_CALLBACK_URL') ?: '',
    ],

    'telebirr' => [
        'enabled' => filter_var(getenv('TELEBIRR_ENABLED') ?: 'false', FILTER_VALIDATE_BOOLEAN),
        'app_id'  => getenv('TELEBIRR_APP_ID') ?: '',
        'app_key' => getenv('TELEBIRR_APP_KEY') ?: '',
    ],
];
