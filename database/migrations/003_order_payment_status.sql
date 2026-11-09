-- Staff payment verification: track payment state on the order itself and
-- allow an order to be marked as paid from the scan/verify screen.
ALTER TABLE orders
  ADD COLUMN payment_status ENUM('unpaid','paid','refunded') NOT NULL DEFAULT 'unpaid' AFTER status;

ALTER TABLE orders
  MODIFY status ENUM('new','pending_payment','confirmed','preparing','ready','served','out_for_delivery','delivered','cancelled','paid') NOT NULL DEFAULT 'new';

UPDATE orders
SET payment_status='paid'
WHERE id IN (SELECT order_id FROM payments WHERE status='paid' AND order_id IS NOT NULL);

CREATE INDEX idx_orders_payment_status ON orders(payment_status);
