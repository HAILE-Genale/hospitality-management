<?php
namespace App\Services;

use App\Core\Config;

/**
 * Direct Telebirr merchant integration.
 *
 * Not implemented: Telebirr's merchant API is not the same contract as Chapa's,
 * and a half-written integration is worse than none. Until it is filled in,
 * isConfigured() stays false, so the API and the UI never offer it — the
 * customer keeps using Chapa, which already routes to Telebirr wallets.
 */
class TelebirrGateway implements PaymentGateway {
    public function isConfigured(): bool { return false; }
    public function initiate(array $payment): array {
        return ['success'=>false,'status'=>'not_configured','message'=>'Direct Telebirr is not available. Use Chapa, which supports Telebirr wallets.'];
    }
    public function verify(string $reference): array { return ['success'=>false,'status'=>'not_configured']; }
    public function refund(string $reference,float $amount): array { return ['success'=>false,'status'=>'not_configured']; }
}
