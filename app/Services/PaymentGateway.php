<?php
namespace App\Services;

interface PaymentGateway {
    public function initiate(array $payment): array;
    public function verify(string $reference): array;
    public function refund(string $reference, float $amount): array;

    /**
     * Has this gateway been set up enough to be offered to customers?
     * Used to hide options that would dead-end, never to expose secrets.
     */
    public function isConfigured(): bool;
}
