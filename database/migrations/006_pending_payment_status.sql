-- Online payments (Chapa, Telebirr, ...) create the order/booking as
-- 'pending_payment': the provider page opens, but the kitchen/delivery/QR
-- side only starts once the backend has verified the charge as paid.
-- Cash / pay-at-hotel keep the old immediate 'confirmed' behaviour.
SET FOREIGN_KEY_CHECKS=0;

ALTER TABLE orders
  MODIFY status ENUM('new','pending_payment','confirmed','preparing','ready','served','out_for_delivery','delivered','cancelled','paid') NOT NULL DEFAULT 'new';

SET FOREIGN_KEY_CHECKS=1;