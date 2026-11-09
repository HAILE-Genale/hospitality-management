<?php
namespace App\Services;

/**
 * Cash needs no provider and no credentials — it is always usable.
 */
class CashGateway implements PaymentGateway {
    public function isConfigured(): bool { return true; }
    public function initiate(array $payment): array {
        return ['success'=>true,'status'=>'paid','reference'=>'CASH-'.date('YmdHis').'-'.random_int(100,999),'checkout_url'=>null];
    }
    public function verify(string $reference): array { return ['success'=>true,'status'=>'paid','reference'=>$reference]; }
    public function refund(string $reference,float $amount): array { return ['success'=>true,'status'=>'refunded','reference'=>$reference,'amount'=>$amount]; }
}
