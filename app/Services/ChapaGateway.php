<?php
namespace App\Services;

class ChapaGateway implements PaymentGateway {
    private string $secret;
    private string $baseUrl;
    private bool $v1;

    /**
     * @param array|null $config Overrides the app config; used by tests and
     *                            the CLI tooling to run against a fake provider.
     */
    public function __construct(?string $secret=null, ?string $baseUrl=null, ?array $config=null){
        $cfg=$config ?? \App\Core\Config::all();
        $chapa=(array)($cfg['chapa'] ?? []);

        $this->secret=trim($secret ?: (string)($chapa['secret_key'] ?? ''));
        $version=strtolower((string)($chapa['api_version'] ?? 'v1'));
        $this->v1=($version !== 'v2') && !str_contains((string)($chapa['api_base'] ?? ''), '/v2');
        $this->baseUrl=rtrim($baseUrl ?: (string)($chapa['api_base'] ?? ''), '/');
    }

    /** Is a usable secret key present? */
    public function isConfigured(): bool {
        return $this->secret !== '';
    }

    /** 'test' or 'live' — derived from the key prefix, never from a guess. */
    public function mode(): string {
        return str_starts_with($this->secret, 'CHASECK_TEST') ? 'test' : 'live';
    }

    /**
     * Wallets the customer can pay with.
     *
     * Chapa only publishes a wallet list on the v2 API, so on v1 (and whenever
     * the provider is unreachable) the built-in list is used. That list is the
     * contract the checkout screen renders against, which is why it lives here
     * rather than in the browser.
     *
     * @return array<int,array{code:string,name:string,logo:?string}>
     */
    public function wallets(): array {
        if(!$this->isConfigured() || $this->v1) return self::defaultWallets();
        $response=$this->request('GET', '/wallets');
        if($response['success']){
            $body=$response['body'];
            $wallets=$body['data'] ?? $body['wallets'] ?? null;
            if(is_array($wallets) && $wallets !== []){
                $mapped=array_values(array_filter(array_map(
                    static fn($w)=>is_array($w) && ($w['code']??$w['slug']??'')!==''
                        ? ['code'=>(string)($w['code']??$w['slug']),'name'=>(string)($w['name']??$w['code']??$w['slug']),'logo'=>$w['logo']??$w['image']??null]
                        : null,
                    $wallets
                )));
                if($mapped) return $mapped;
            }
        }
        \App\Core\Logger::warning('Chapa wallets unavailable, using built-in list', ['error'=>$response['message']??'']);
        return self::defaultWallets();
    }

    /**
     * Cheap reachability probe used by the setup check: can this server talk
     * to Chapa at all? No credentials and no money involved.
     */
    public function ping(): bool {
        $host=(string)parse_url($this->baseUrl, PHP_URL_HOST);
        if($host==='') return false;
        $port=(int)(parse_url($this->baseUrl, PHP_URL_PORT) ?: (str_starts_with($this->baseUrl,'https')?443:80));
        $errno=0; $errstr='';
        $socket=@fsockopen($host,$port,$errno,$errstr,5);
        if(!$socket) return false;
        fclose($socket);
        return true;
    }

    /**
     * The wallets this app supports. Kept here (not in the browser) so the
     * checkout screen, the API and the docs can never disagree.
     *
     * @return array<int,array{code:string,name:string,logo:?string}>
     */
    public static function defaultWallets(): array {
        $logo='https://www.chapa.co/assets/images/wallets/%s.png';
        return [
            ['code'=>'telebirr','name'=>'Telebirr','logo'=>sprintf($logo,'telebirr')],
            ['code'=>'cbebirr','name'=>'CBE Birr','logo'=>sprintf($logo,'cbe')],
            ['code'=>'awashbirr','name'=>'Awash Birr','logo'=>sprintf($logo,'awash')],
            ['code'=>'amole','name'=>'Amole','logo'=>sprintf($logo,'amole')],
            ['code'=>'ebirr','name'=>'eBirr','logo'=>sprintf($logo,'ebirr')],
            ['code'=>'bank','name'=>'Bank Transfer','logo'=>sprintf($logo,'bank')],
            ['code'=>'card','name'=>'Card','logo'=>sprintf($logo,'card')],
            ['code'=>'mpesa','name'=>'M-PESA','logo'=>sprintf($logo,'mpesa')],
        ];
    }

    public function initiate(array $payment): array {
        if(!$this->secret) return ['success'=>false,'status'=>'configuration_required','message'=>'Online payments are not configured. Add CHAPA_SECRET to .env (see .env.example).'];

        $merchantReference=$payment['reference'] ?? $this->buildReference($payment);
        $customer=$this->customerPayload($payment['customer'] ?? []);
        if($this->v1) return $this->initiateV1($payment, $merchantReference, $customer);

        $payload=[
            'amount'=>(float)($payment['amount'] ?? 0),
            'currency'=>strtoupper($payment['currency'] ?? 'ETB'),
            'tx_ref'=>$merchantReference,
        ];

        $customer=$this->customerPayload($payment['customer'] ?? []);
        if($customer) $payload['customer']=$customer;

        // Hints so Chapa's checkout presents/orders the wallet the customer chose.
        $preferred=$this->paymentMethodHints($payment['payment_methods'] ?? $payment['wallet'] ?? null);
        if($preferred) $payload['preferred_payment_methods']=$preferred;

        // Post-payment endpoints. The backend re-verifies before fulfilling.
        $returnUrl=trim((string)($payment['return_url'] ?? ''));
        if($returnUrl !== '') $payload['return_url']=$returnUrl;
        $callbackUrl=trim((string)($payment['callback_url'] ?? ''));
        if($callbackUrl !== '') $payload['callback_url']=$callbackUrl;

        $meta=array_filter([
            'order_id'=>$payment['order_id'] ?? null,
            'reservation_id'=>$payment['reservation_id'] ?? null,
            'reservation_no'=>$payment['reservation_no'] ?? null,
            'wallet'=>trim((string)($payment['wallet'] ?? '')),
            'gateway'=>$payment['gateway'] ?? 'chapa',
        ], fn($value)=>$value !== null && $value !== '');
        if($meta) $payload['meta']=$meta;

        $response=$this->request('POST', '/payments/hosted', $payload, $merchantReference);
        if(!$response['success']){
            return [
                'success'=>false,
                'status'=>'error',
                'reference'=>$merchantReference,
                'merchant_reference'=>$merchantReference,
                'message'=>$response['message'],
                'provider_response'=>$response['body'],
            ];
        }

        $data=$response['body']['data'] ?? [];
        $checkoutUrl=$data['checkout_url'] ?? null;
        // Prefer an explicit reference, then the id embedded in the checkout link.
        $reference=$data['chapa_reference'] ?? $data['reference'] ?? $data['id'] ?? null;
        if(!$reference && is_string($checkoutUrl) && preg_match('#/([A-Za-z0-9_\-]+)/?$#', $checkoutUrl, $m)){
            $reference=$m[1];
        }
        $reference=$reference ?: $merchantReference;
        return [
            'success'=>true,
            'status'=>'pending',
            'reference'=>$reference,
            'merchant_reference'=>$merchantReference,
            'checkout_url'=>$checkoutUrl,
            'provider'=>'chapa',
            'provider_response'=>$response['body'],
        ];
    }

    private function initiateV1(array $payment, string $merchantReference, array $customer): array {
        // Legacy v1 API — form-encoded POST to /transaction/initialize,
        // then the customer pays on data.checkout_url. Verified via tx_ref.
        $fields=[
            'amount'=>(string)(float)($payment['amount'] ?? 0),
            'currency'=>strtoupper($payment['currency'] ?? 'ETB'),
            'tx_ref'=>$merchantReference,
        ];
        if(isset($customer['first_name']) && $customer['first_name'] !== '') $fields['first_name']=$customer['first_name'];
        if(isset($customer['last_name']) && $customer['last_name'] !== '') $fields['last_name']=$customer['last_name'];
        if(isset($customer['email']) && $customer['email'] !== '') $fields['email']=$customer['email'];
        if(isset($customer['phone_number']) && $customer['phone_number'] !== '') $fields['phone_number']=$customer['phone_number'];

        $returnUrl = trim((string)($payment['return_url'] ?? ''));
        $callbackUrl = trim((string)($payment['callback_url'] ?? ''));
        
        if ($returnUrl !== '') $fields['return_url'] = $returnUrl;
        if ($callbackUrl !== '') $fields['callback_url'] = $callbackUrl;

        $meta=array_filter([
            'order_id'=>$payment['order_id'] ?? null,
            'reservation_id'=>$payment['reservation_id'] ?? null,
            'reservation_no'=>$payment['reservation_no'] ?? null,
            'wallet'=>trim((string)($payment['wallet'] ?? '')),
            'gateway'=>$payment['gateway'] ?? 'chapa',
        ], fn($value)=>$value !== null && $value !== '');
        // v1 expects meta as key->value pairs, not a JSON string.
        if($meta) $fields['meta']=$meta;

        $response=$this->request('POST', '/transaction/initialize', $fields, $merchantReference, true);
        if(!$response['success']){
            \App\Core\Logger::warning('Chapa v1 initiate failed', [
                'reference'=>$merchantReference,
                'error'=>$response['message'],
                'response'=>$response['body'],
                'fields'=>$fields
            ]);
            return [
                'success'=>false,
                'status'=>'error',
                'reference'=>$merchantReference,
                'merchant_reference'=>$merchantReference,
                'message'=>$response['message'],
                'provider_response'=>$response['body'],
            ];
        }

        $data=$response['body']['data'] ?? [];
        // v1 verify key is the tx_ref; store Chapa's own id when present so
        // callbacks/verification can use either.
        $reference=$data['tx_ref'] ?? $merchantReference;
        return [
            'success'=>true,
            'status'=>'pending',
            'reference'=>$reference,
            'merchant_reference'=>$merchantReference,
            'checkout_url'=>$data['checkout_url'] ?? null,
            'provider'=>'chapa',
            'provider_response'=>$response['body'],
        ];
    }

    public function verify(string $reference): array {
        if(!$this->secret) return ['success'=>false,'status'=>'configuration_required','message'=>'Online payments are not configured. Add CHAPA_SECRET to .env (see .env.example).'];

        if($this->v1){
            $response=$this->request('GET', '/transaction/verify/'.rawurlencode($reference), null, null, false);
            if(!$response['success']){
                return [
                    'success'=>false,
                    'status'=>'error',
                    'reference'=>$reference,
                    'message'=>$response['message'],
                    'provider_response'=>$response['body'],
                ];
            }
            $data=$response['body']['data'] ?? [];
            $st=$this->normalizeStatus(trim((string)($data['status'] ?? '')));
            return [
                'success'=>true,
                'status'=>$st,
                'reference'=>$data['tx_ref'] ?? $reference,
                'merchant_reference'=>$data['tx_ref'] ?? null,
                'amount'=>$data['amount'] ?? null,
                'currency'=>$data['currency'] ?? null,
                'provider'=>'chapa',
                'provider_response'=>$response['body'],
            ];
        }

        $response=$this->request('GET', '/payments/'.rawurlencode($reference).'/verify');
        if(!$response['success']){
            return [
                'success'=>false,
                'status'=>'error',
                'reference'=>$reference,
                'message'=>$response['message'],
                'provider_response'=>$response['body'],
            ];
        }

        $data=$response['body']['data'] ?? [];
        $st=$this->normalizeStatus($data['status'] ?? $response['body']['status'] ?? 'pending');
        return [
            'success'=>true,
            'status'=>$st,
            'reference'=>$data['chapa_reference'] ?? $data['reference'] ?? $reference,
            'merchant_reference'=>$data['merchant_reference'] ?? null,
            'amount'=>$data['amount'] ?? null,
            'currency'=>$data['currency'] ?? null,
            'provider'=>'chapa',
            'provider_response'=>$response['body'],
        ];
    }
    public function refund(string $reference,float $amount): array { return ['success'=>false,'status'=>'not_configured']; }

    private function request(string $method, string $path, ?array $payload=null, ?string $idempotencyKey=null, bool $json=true): array {
        $url=$this->baseUrl.$path;
        $headers=[
            'Authorization: Bearer '.$this->secret,
            'Content-Type: '.($json ? 'application/json' : 'application/x-www-form-urlencoded'),
            'Accept: application/json',
        ];
        if($idempotencyKey) $headers[]='Idempotency-Key: '.$idempotencyKey;

        $body=null;
        if($payload !== null){
            $body=$json ? json_encode($payload, JSON_UNESCAPED_SLASHES) : http_build_query($payload);
            if($json && $body === false){
                return ['success'=>false,'message'=>'Could not encode Chapa request payload','body'=>null];
            }
        }

        // Your host's DNS may rotate the gateway between slow/unreachable IPs, so
        // retry transport-level failures a few times before giving up.
        $maxAttempts=3;
        $timeout=max(3,(int)(\App\Core\Config::get('chapa.timeout', 25) ?: 25));
        $raw=null; $code=0; $error=''; $attempt=0;

        if(function_exists('curl_init')){
            for($attempt=1; $attempt<=$maxAttempts; $attempt++){
                $ch=curl_init($url);
                curl_setopt_array($ch, [
                    CURLOPT_RETURNTRANSFER=>true,
                    CURLOPT_CUSTOMREQUEST=>$method,
                    CURLOPT_HTTPHEADER=>$headers,
                    CURLOPT_TIMEOUT=>$timeout,
                    CURLOPT_CONNECTTIMEOUT=>min(10,$timeout),
                    CURLOPT_IPRESOLVE=>CURL_IPRESOLVE_V4,
                    CURLOPT_NOSIGNAL=>true,
                ]);
                if($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
                $raw=curl_exec($ch);
                $error=curl_error($ch);
                $code=(int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);
                if($raw !== false) break; // transport succeeded (HTTP errors are still responses)
                if($attempt < $maxAttempts) usleep(300000); // 300ms backoff
            }
            if($raw === false){
                return ['success'=>false,'message'=>$error ?: 'Chapa request failed','body'=>null];
            }
        } else {
            $context=stream_context_create(['http'=>[
                'method'=>$method,
                'header'=>implode("\r\n", $headers),
                'content'=>$body ?? '',
                'timeout'=>$timeout,
                'ignore_errors'=>true,
            ]]);
            $raw=@file_get_contents($url, false, $context);
            $code=0;
            if(isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $matches)){
                $code=(int)$matches[1];
            }
            if($raw === false){
                return ['success'=>false,'message'=>'Chapa request failed','body'=>null];
            }
        }

        $decoded=json_decode($raw, true);
        if(!is_array($decoded)){
            return ['success'=>false,'message'=>'Chapa returned an invalid response','body'=>$raw];
        }

        $apiStatus=strtolower((string)($decoded['status'] ?? ''));
        $success=$code >= 200 && $code < 300 && $apiStatus !== 'error' && $apiStatus !== 'failed';

        // Chapa sometimes returns the message as an object (e.g. validation errors
        // like {"email":["validation.email"]}). Flatten it to a readable string.
        $rawMsg = $decoded['message'] ?? ($success ? 'OK' : 'Chapa request failed');
        if (is_array($rawMsg)) {
            $parts = [];
            array_walk_recursive($rawMsg, function($v) use (&$parts) { $parts[] = (string)$v; });
            $rawMsg = implode('; ', array_unique($parts));
        }
        $message = is_string($rawMsg) ? $rawMsg : json_encode($rawMsg);

        return [
            'success'  => $success,
            'message'  => $message,
            'body'     => $decoded,
        ];
    }

    private function buildReference(array $payment): string {
        $prefix=isset($payment['reservation_id']) ? 'RSV' : 'ORD';
        return 'CHAPA-'.$prefix.'-'.date('YmdHis').'-'.bin2hex(random_bytes(4));
    }

    private function paymentMethodHints(string|array|null $wallet): array {
        if(!$wallet) return [];
        $hints=is_array($wallet) ? array_values($wallet) : [$wallet];
        $result=[];
        foreach($hints as $h){
            $h=trim((string)$h);
            if($h !== '') $result[]=$h;
        }
        return array_values(array_unique($result));
    }

    private function customerPayload(array $customer): array {
        $name  = trim((string)($customer['name']  ?? ''));
        $parts = preg_split('/\s+/', $name, 2);
        $email = trim((string)($customer['email'] ?? ''));

        // Build a deterministic but valid fallback email so Chapa never rejects
        // the request with a validation error when the customer omits their email.
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $phone = preg_replace('/[^0-9]/', '', (string)($customer['phone'] ?? ''));
            $slug  = $phone !== '' ? $phone : dechex(crc32($name ?: 'guest'));
            $email = 'guest.' . $slug . '@noemail.com';
        }

        $payload = [
            'first_name'   => $parts[0] ?? 'Guest',
            'last_name'    => !empty($parts[1]) ? $parts[1] : 'Customer',
            'email'        => $email,
            'phone_number' => $this->normalizePhone((string)($customer['phone'] ?? '0900123456')),
        ];
        return array_filter($payload, fn($value) => $value !== null && $value !== '');
    }

    private function normalizePhone(string $phone): ?string {
        $phone=preg_replace('/[\s-]+/', '', trim($phone));
        if($phone === '') return null;
        if(str_starts_with($phone, '+')) return $phone;
        if(str_starts_with($phone, '251')) return '+'.$phone;
        if(str_starts_with($phone, '0') && strlen($phone) === 10) return '+251'.substr($phone, 1);
        return $phone;
    }

    private function normalizeStatus(string $status): string {
        // Chapa returns compound values like "failed/cancelled".
        $status=strtolower(trim($status));
        $status=strtok($status, '/') ?: $status;
        return match($status){
            'success','paid'=>'paid',
            'failed','cancelled','canceled','incomplete'=>'failed',
            'refunded'=>'refunded',
            default=>'pending',
        };
    }
}
