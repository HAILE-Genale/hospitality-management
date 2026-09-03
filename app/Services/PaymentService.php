<?php
namespace App\Services;

interface PaymentGateway {
    public function initiate(array $payment): array;
    public function verify(string $reference): array;
    public function refund(string $reference, float $amount): array;
}

class CashGateway implements PaymentGateway {
    public function initiate(array $payment): array {
        return ['success'=>true,'status'=>'paid','reference'=>'CASH-'.date('YmdHis').'-'.random_int(100,999),'checkout_url'=>null];
    }
    public function verify(string $reference): array { return ['success'=>true,'status'=>'paid','reference'=>$reference]; }
    public function refund(string $reference,float $amount): array { return ['success'=>true,'status'=>'refunded','reference'=>$reference,'amount'=>$amount]; }
}

class ChapaGateway implements PaymentGateway {
    private string $secret;
    public function __construct(?string $secret=null){$this->secret=$secret ?: (getenv('CHAPA_SECRET') ?: '');}
    public function initiate(array $payment): array {
        if(!$this->secret) return ['success'=>false,'status'=>'configuration_required','message'=>'Set CHAPA_SECRET'];
        // Sample adapter. Use the current Chapa API documentation to set endpoint/payload/signature.
        return ['success'=>false,'status'=>'not_configured','message'=>'Replace sample request with current Chapa API endpoint and credentials.'];
    }
    public function verify(string $reference): array { return ['success'=>false,'status'=>'not_configured']; }
    public function refund(string $reference,float $amount): array { return ['success'=>false,'status'=>'not_configured']; }
}

class TelebirrGateway implements PaymentGateway {
    public function initiate(array $payment): array {
        return ['success'=>false,'status'=>'not_configured','message'=>'Configure Telebirr merchant credentials and current API contract.'];
    }
    public function verify(string $reference): array { return ['success'=>false,'status'=>'not_configured']; }
    public function refund(string $reference,float $amount): array { return ['success'=>false,'status'=>'not_configured']; }
}

class PaymentService {
    public static function gateway(string $name): PaymentGateway {
        return match(strtolower($name)){
            'cash'=>new CashGateway(),
            'chapa'=>new ChapaGateway(),
            'telebirr'=>new TelebirrGateway(),
            default=>throw new \InvalidArgumentException('Unsupported gateway')
        };
    }
}
