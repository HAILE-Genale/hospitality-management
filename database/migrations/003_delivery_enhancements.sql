-- PWA/delivery enhancements migration
-- 1) Link each dispatch driver record to a staff login account
--    so drivers can log in and see their assigned work.
-- 2) Store a live Google Maps share link that the driver pastes in
--    from the app so managers can see their real-time location.
SET FOREIGN_KEY_CHECKS=0;

ALTER TABLE delivery_drivers
  ADD COLUMN user_id BIGINT UNSIGNED NULL AFTER status,
  ADD COLUMN map_url VARCHAR(500) NULL AFTER user_id,
  ADD COLUMN updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  ADD CONSTRAINT fk_delivery_drivers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;

SET FOREIGN_KEY_CHECKS=1;
