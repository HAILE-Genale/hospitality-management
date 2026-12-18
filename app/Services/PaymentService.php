<?php
namespace App\Services;

use App\Core\Config;

/**
 * Facade over the payment gateways and the payment configuration.
 *
 * The API layer talks to this class; it never talks to a gateway directly and
 * never reads environment variables itself. Adding a second online gateway
 * means adding a class in this namespace and one line in gateway() — the
 * order/booking flow does not change.
 *
 * Gateways (one class per file, matching the autoloader):
 *   PaymentGateway   — the contract
 *   CashGateway      — settles immediately, no provider
 *   ChapaGateway     — Telebirr / CBE Birr / Awash / cards via Chapa
 *   TelebirrGateway  — direct Telebirr merchant integration (optional)
 */
class PaymentService
{
    /** Gateways that never talk to a remote provider. */
    public const OFFLINE_GATEWAYS = ['cash', 'pay_at_hotel'];

    public static function gateway(string $name, ?array $config = null): PaymentGateway
    {
        return match (strtolower(trim($name))) {
            'cash', 'pay_at_hotel'  => new CashGateway(),
            'chapa'                => new ChapaGateway(null, null, $config),
            'telebirr'             => new TelebirrGateway(),
            default                => throw new \InvalidArgumentException('Unsupported gateway'),
        };
    }

    /** True for a gateway that settles online and therefore needs verifying. */
    public static function isOnlineGateway(string $name): bool
    {
        return !in_array(strtolower(trim($name)), self::OFFLINE_GATEWAYS, true);
    }

    /**
     * Are online payments switched on AND configured?
     *
     * The API refuses online orders outright when this is false, so a
     * half-finished setup can never take a customer half way through a
     * payment they cannot finish.
     */
    public static function onlinePaymentsReady(): bool
    {
        return self::gatewayReady(Config::get('payments.default_gateway', 'chapa'));
    }

    /**
     * Is one specific gateway switched on AND configured?
     *
     * Readiness is per gateway, not global: an install with Chapa keys but no
     * Telebirr merchant account must not report the Telebirr option as usable.
     */
    public static function gatewayReady(string $name): bool
    {
        if (!Config::get('payments.enabled', true)) {
            return false;
        }
        if (!self::isOnlineGateway($name)) {
            return Config::get('payments.cash_enabled', true);
        }
        return match (strtolower(trim($name))) {
            'chapa'                => Config::get('chapa.enabled', false) && (new ChapaGateway())->isConfigured(),
            'telebirr'             => (new TelebirrGateway())->isConfigured(),
            default                => false,
        };
    }

    /**
     * Safe, non-secret view of the payment configuration for the browser.
     *
     * The browser uses this to decide which methods to offer. The secret key,
     * the encryption key are never included, and in live mode not even the
     * sandbox phone number appears.
     */
    public static function publicConfig(): array
    {
        $chapaReady = self::gatewayReady('chapa');
        $inTestMode = Config::get('chapa.mode') === 'test';

        $out = [
            'enabled'         => Config::get('payments.enabled', true),
            'online_ready'    => self::onlinePaymentsReady(),
            'cash_enabled'    => Config::get('payments.cash_enabled', true),
            'default_gateway' => Config::get('payments.default_gateway', 'chapa'),
            'currency'        => Config::get('chapa.currency', Config::get('currency', 'ETB')),
            'provider'        => 'chapa',
            // Readiness is computed per gateway, so a gateway without
            // credentials is reported as not ready instead of being offered
            // and failing at the payment step.
            'gateways'        => [
                ['code' => 'cash', 'name' => 'Cash', 'online' => false,
                 'ready' => Config::get('payments.cash_enabled', true)],
                ['code' => 'chapa', 'name' => 'Chapa (Telebirr, CBE Birr, card…)', 'online' => true,
                 'ready' => self::gatewayReady('chapa')],
                ['code' => 'telebirr', 'name' => 'Telebirr (direct)', 'online' => true,
                 'ready' => self::gatewayReady('telebirr')],
            ],
        ];

        if ($chapaReady) {
            $out['chapa'] = [
                'enabled'    => true,
                'mode'       => Config::get('chapa.mode'),
                'public_key' => Config::get('chapa.public_key'),
                'currency'   => Config::get('chapa.currency'),
            ];
            // Sandbox helpers are only meaningful with sandbox keys, and only
            // the phone number is published. The OTP stays on the test card in
            // the docs; the secret key and encryption key never leave the server.
            if ($inTestMode) {
                $out['chapa']['test_mode']  = true;
                $out['chapa']['test_phone'] = Config::get('chapa.test_phone');
            }
        }

        return $out;
    }

    /**
     * Where Chapa POSTs its webhook confirmation.
     *
     * Owned by the server, not the browser, so moving the site to a new
     * domain is a one-line .env change rather than a code change.
     */
    public static function callbackUrl(): string
    {
        $configured = (string) Config::get('chapa.callback_url', '');
        return $configured !== '' ? $configured : Config::baseUrl() . '/api.php?action=chapa_callback';
    }

    /** Where Chapa sends the customer back to when we have to pick. */
    public static function defaultReturnUrl(): string
    {
        $configured = (string) Config::get('chapa.return_url', '');
        return $configured !== '' ? $configured : Config::baseUrl() . '/menu?payment=chapa';
    }

    /**
     * Normalises the URLs handed to a gateway: a browser-supplied value wins
     * (it carries a resume token), otherwise the configured/derived default is
     * used. This is what lets the integration survive a domain change.
     */
    public static function resolveUrls(array $payment): array
    {
        $payment['return_url']   = trim((string) ($payment['return_url'] ?? '')) ?: self::defaultReturnUrl();
        $payment['callback_url'] = trim((string) ($payment['callback_url'] ?? '')) ?: self::callbackUrl();
        return $payment;
    }
}
