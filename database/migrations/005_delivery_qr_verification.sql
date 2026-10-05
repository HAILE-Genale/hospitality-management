-- Delivery QR verification workflow.
-- 1) Each delivery gets a cryptographically random verify token, issued ONLY
--    after payment has been verified paid (never from the frontend).
-- 2) The token is stored hashed? No — it is stored as-is on the server side
--    in the database, is never placed in URLs or tokens exposed to the public,
--    and is cleared (invalidated) when the delivery is completed.
-- 3) delivered_by records which staff user confirmed the delivery.
SET FOREIGN_KEY_CHECKS=0;

ALTER TABLE delivery_orders
  ADD COLUMN verify_token CHAR(64) UNIQUE NULL AFTER delivered_at,
  ADD COLUMN verify_issued_at DATETIME NULL AFTER verify_token,
  ADD COLUMN delivered_by BIGINT UNSIGNED NULL AFTER verify_issued_at,
  ADD CONSTRAINT fk_delivery_orders_delivered_by FOREIGN KEY (delivered_by) REFERENCES users(id) ON DELETE SET NULL;

SET FOREIGN_KEY_CHECKS=1;