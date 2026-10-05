-- Demo: 4 dispatch drivers with login accounts and workloads 2,1,4,0.
-- Run AFTER schema.sql + seed.sql + 003_delivery_enhancements migration.
-- Idempotent: safe to run multiple times.
SET FOREIGN_KEY_CHECKS=0;

DELETE FROM delivery_orders WHERE order_id IN (SELECT id FROM orders WHERE order_no LIKE 'ORD-DRV-%');

-- Clean old demo driver dispatch rows and their linked users
DELETE FROM delivery_drivers WHERE name IN ('Abebe Tesfaye','Selam Girma','Dawit Lemma','Hiwot Desta','Yonas Alemu','Kebede Zewdu');
DELETE FROM users WHERE email IN ('abebe@driver.com','selam@driver.com','dawit@driver.com','hiwot@driver.com','yonas@driver.com','kebede@driver.com');

SET FOREIGN_KEY_CHECKS=1;

-- 4 login accounts (staff users, 'Driver' role = id 5)
INSERT INTO users(branch_id,role_id,name,email,password_hash) VALUES
(1,5,'Abebe Tesfaye','abebe@driver.com', '$2y$10$O5dgWLD5rKUsj0bLsqSPROvaGkdCVScxEKQHdd5XSt5exOMs.cA2S'),
(1,5,'Selam Girma','selam@driver.com',   '$2y$10$O5dgWLD5rKUsj0bLsqSPROvaGkdCVScxEKQHdd5XSt5exOMs.cA2S'),
(1,5,'Dawit Lemma','dawit@driver.com',   '$2y$10$O5dgWLD5rKUsj0bLsqSPROvaGkdCVScxEKQHdd5XSt5exOMs.cA2S'),
(1,5,'Hiwot Desta','hiwot@driver.com',   '$2y$10$O5dgWLD5rKUsj0bLsqSPROvaGkdCVScxEKQHdd5XSt5exOMs.cA2S');

-- 4 dispatch driver records linked to those accounts.
-- Workload is COMPUTED from active delivery_orders, but we seed active orders
-- below so resulting workloads are 2,1,4,0 (Abebe=2, Selam=1, Dawit=4, Hiwot=0).
INSERT INTO delivery_drivers(branch_id,name,phone,status,user_id) VALUES
(1,'Abebe Tesfaye','+251911222333','busy',   (SELECT id FROM users WHERE email='abebe@driver.com')),
(1,'Selam Girma','+251922333444','busy',     (SELECT id FROM users WHERE email='selam@driver.com')),
(1,'Dawit Lemma','+251933444555','busy',     (SELECT id FROM users WHERE email='dawit@driver.com')),
(1,'Hiwot Desta','+251944555666','available',(SELECT id FROM users WHERE email='hiwot@driver.com'));

-- Seed active delivery orders to realise workloads 2,1,4,0
-- (existing customers + addresses reused).
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,delivery_fee,total,notes) VALUES
('ORD-DRV-A1',1,(SELECT id FROM customers WHERE phone='+251933444555'),NULL,'delivery','out_for_delivery',200,9,209,''),
('ORD-DRV-A2',1,(SELECT id FROM customers WHERE phone='+251944555666'),NULL,'delivery','out_for_delivery',180,9,189,''),
('ORD-DRV-S1',1,(SELECT id FROM customers WHERE phone='+251955666777'),NULL,'delivery','out_for_delivery',120,9,129,''),
('ORD-DRV-D1',1,(SELECT id FROM customers WHERE phone='+251966777888'),NULL,'delivery','out_for_delivery',150,9,159,''),
('ORD-DRV-D2',1,(SELECT id FROM customers WHERE phone='+251933444555'),NULL,'delivery','out_for_delivery',90,9,99,''),
('ORD-DRV-D3',1,(SELECT id FROM customers WHERE phone='+251944555666'),NULL,'delivery','out_for_delivery',110,9,119,''),
('ORD-DRV-D4',1,(SELECT id FROM customers WHERE phone='+251955666777'),NULL,'delivery','out_for_delivery',80,9,89,'');

INSERT INTO delivery_orders(order_id,address_id,zone_id,driver_id,status,assigned_at) VALUES
((SELECT id FROM orders WHERE order_no='ORD-DRV-A1'),(SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251933444555'),1,(SELECT id FROM delivery_drivers WHERE name='Abebe Tesfaye'),'out_for_delivery',NOW()),
((SELECT id FROM orders WHERE order_no='ORD-DRV-A2'),(SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251944555666'),1,(SELECT id FROM delivery_drivers WHERE name='Abebe Tesfaye'),'out_for_delivery',NOW()),
((SELECT id FROM orders WHERE order_no='ORD-DRV-S1'),(SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251955666777'),1,(SELECT id FROM delivery_drivers WHERE name='Selam Girma'),'out_for_delivery',NOW()),
((SELECT id FROM orders WHERE order_no='ORD-DRV-D1'),(SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251966777888'),1,(SELECT id FROM delivery_drivers WHERE name='Dawit Lemma'),'out_for_delivery',NOW()),
((SELECT id FROM orders WHERE order_no='ORD-DRV-D2'),(SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251933444555'),1,(SELECT id FROM delivery_drivers WHERE name='Dawit Lemma'),'out_for_delivery',NOW()),
((SELECT id FROM orders WHERE order_no='ORD-DRV-D3'),(SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251944555666'),1,(SELECT id FROM delivery_drivers WHERE name='Dawit Lemma'),'out_for_delivery',NOW()),
((SELECT id FROM orders WHERE order_no='ORD-DRV-D4'),(SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251955666777'),1,(SELECT id FROM delivery_drivers WHERE name='Dawit Lemma'),'out_for_delivery',NOW());
