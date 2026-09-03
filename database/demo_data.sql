-- Demo enrichment data for the React SPA demonstration.
-- Idempotent: safe to run multiple times. Run AFTER schema.sql + seed.sql.
-- Adds drivers, delivery orders with map coordinates, customers, payments,
-- expenses, reservations and room activity.

SET FOREIGN_KEY_CHECKS=0;

-- ---- Cleanup any previously-inserted demo rows ----
DELETE FROM delivery_orders  WHERE order_id IN (SELECT id FROM orders WHERE order_no LIKE 'ORD-DEMO-%');
DELETE FROM order_items      WHERE order_id IN (SELECT id FROM orders WHERE order_no LIKE 'ORD-DEMO-%');
DELETE FROM kitchen_orders   WHERE order_id IN (SELECT id FROM orders WHERE order_no LIKE 'ORD-DEMO-%');
DELETE FROM payments         WHERE reference IN ('CASH-DEMO-0001','CASH-DEMO-0002','CHAPA-DEMO-0003','TLB-DEMO-0004','PEND-DEMO-0005');
DELETE FROM expenses         WHERE description IN ('Monthly cleaning supplies','Electricity and water','Kitchen staff advance','Social media ads');
DELETE FROM reservations     WHERE reservation_no LIKE 'RSV-DEMO-%';
DELETE FROM orders           WHERE order_no LIKE 'ORD-DEMO-%';
DELETE FROM customer_addresses WHERE customer_id IN (SELECT id FROM customers WHERE phone IN ('+251933444555','+251944555666','+251955666777','+251966777888'));
DELETE FROM customers        WHERE phone IN ('+251933444555','+251944555666','+251955666777','+251966777888');
DELETE FROM delivery_drivers WHERE name IN ('Abebe Tesfaye','Selam Girma');

SET FOREIGN_KEY_CHECKS=1;

-- ---- Drivers ----
INSERT INTO delivery_drivers(branch_id,name,phone,status) VALUES
(1,'Abebe Tesfaye','+251911222333','available'),
(1,'Selam Girma','+251922333444','busy');

-- ---- Customers + addresses (Addis Ababa coordinates) ----
INSERT INTO customers(name,phone) VALUES
('Marta Alemu','+251933444555'),
('Dawit Haile','+251944555666'),
('Hanna Bekele','+251955666777'),
('Yonas Kebede','+251966777888');

INSERT INTO customer_addresses(customer_id,label,address,latitude,longitude) VALUES
((SELECT id FROM customers WHERE phone='+251933444555'),'Home','Bole, Addis Ababa',8.990000,38.787000),
((SELECT id FROM customers WHERE phone='+251944555666'),'Office','Kazanchis, Addis Ababa',9.015000,38.757000),
((SELECT id FROM customers WHERE phone='+251955666777'),'Home','Bole Medhanealem, Addis Ababa',9.001000,38.770000),
((SELECT id FROM customers WHERE phone='+251966777888'),'Home','Gotera, Addis Ababa',8.955000,38.782000);

-- ---- Delivery orders (branch ~ Addis Ababa centre 9.03, 38.74) ----
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES
('ORD-DEMO-001',1,(SELECT id FROM customers WHERE phone='+251944555666'),NULL,'delivery','out_for_delivery',650,0,180,830,'Leave at reception',DATE_SUB(NOW(),INTERVAL 55 MINUTE)),
('ORD-DEMO-002',1,(SELECT id FROM customers WHERE phone='+251933444555'),NULL,'delivery','new',700,0,180,880,'Ring the bell',DATE_SUB(NOW(),INTERVAL 4 HOUR)),
('ORD-DEMO-003',1,(SELECT id FROM customers WHERE phone='+251955666777'),NULL,'delivery','out_for_delivery',450,0,100,550,'',DATE_SUB(NOW(),INTERVAL 25 MINUTE)),
('ORD-DEMO-004',1,(SELECT id FROM customers WHERE phone='+251966777888'),NULL,'delivery','delivered',450,0,100,550,'',DATE_SUB(NOW(),INTERVAL 1 DAY));

INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES
((SELECT id FROM orders WHERE order_no='ORD-DEMO-001'),2,1,650,650),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-002'),6,2,200,400),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-003'),7,1,350,350),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-003'),3,1,100,100),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-004'),1,1,450,450);

INSERT INTO kitchen_orders(order_id,status) VALUES
((SELECT id FROM orders WHERE order_no='ORD-DEMO-001'),'ready'),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-002'),'new'),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-003'),'preparing'),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-004'),'served');

INSERT INTO delivery_orders(order_id,address_id,zone_id,driver_id,status,assigned_at,delivered_at) VALUES
((SELECT id FROM orders WHERE order_no='ORD-DEMO-001'),
 (SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251944555666'),
 1,(SELECT id FROM delivery_drivers WHERE name='Selam Girma'),'out_for_delivery',DATE_SUB(NOW(),INTERVAL 40 MINUTE),NULL),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-002'),
 (SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251933444555'),
 1,NULL,'pending',NULL,NULL),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-003'),
 (SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251955666777'),
 1,(SELECT id FROM delivery_drivers WHERE name='Abebe Tesfaye'),'out_for_delivery',DATE_SUB(NOW(),INTERVAL 20 MINUTE),NULL),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-004'),
 (SELECT a.id FROM customer_addresses a JOIN customers c ON c.id=a.customer_id WHERE c.phone='+251966777888'),
 2,(SELECT id FROM delivery_drivers WHERE name='Abebe Tesfaye'),'delivered',DATE_SUB(NOW(),INTERVAL 1 DAY),DATE_SUB(NOW(),INTERVAL 1 DAY)+INTERVAL 40 MINUTE);

-- ---- Payments ----
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES
(1,'cash','CASH-DEMO-0001',200,'ETB','paid','{"demo":1}',DATE_SUB(NOW(),INTERVAL 3 HOUR),DATE_SUB(NOW(),INTERVAL 3 HOUR)),
(2,'cash','CASH-DEMO-0002',1890,'ETB','paid','{"demo":1}',DATE_SUB(NOW(),INTERVAL 2 HOUR),DATE_SUB(NOW(),INTERVAL 2 HOUR)),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-001'),'chapa','CHAPA-DEMO-0003',830,'ETB','paid','{"demo":1}',DATE_SUB(NOW(),INTERVAL 50 MINUTE),DATE_SUB(NOW(),INTERVAL 55 MINUTE)),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-004'),'telebirr','TLB-DEMO-0004',550,'ETB','paid','{"demo":1}',DATE_SUB(NOW(),INTERVAL 1 DAY),DATE_SUB(NOW(),INTERVAL 1 DAY)),
((SELECT id FROM orders WHERE order_no='ORD-DEMO-002'),NULL,'PEND-DEMO-0005',880,'ETB','pending','{"demo":1}',NULL,DATE_SUB(NOW(),INTERVAL 4 HOUR));

-- ---- Expenses ----
INSERT INTO expenses(branch_id,category,amount,description,expense_date) VALUES
(1,'Supplies',3500,'Monthly cleaning supplies',DATE_SUB(CURDATE(),INTERVAL 5 DAY)),
(1,'Utilities',2200,'Electricity and water',DATE_SUB(CURDATE(),INTERVAL 3 DAY)),
(1,'Payroll',15000,'Kitchen staff advance',DATE_SUB(CURDATE(),INTERVAL 2 DAY)),
(1,'Marketing',1200,'Social media ads',DATE_SUB(CURDATE(),INTERVAL 1 DAY));

-- ---- Reservations + room activity ----
INSERT INTO reservations(reservation_no,branch_id,room_id,customer_id,check_in,check_out,adults,status,total,notes,created_at) VALUES
('RSV-DEMO-001',1,1,(SELECT id FROM customers WHERE phone='+251944555666'),CURDATE(),DATE_ADD(CURDATE(),INTERVAL 2 DAY),1,'checked_in',2500,'City view',NOW()),
('RSV-DEMO-002',1,3,(SELECT id FROM customers WHERE phone='+251933444555'),DATE_ADD(CURDATE(),INTERVAL 1 DAY),DATE_ADD(CURDATE(),INTERVAL 3 DAY),2,'confirmed',4200,'',NOW()),
('RSV-DEMO-003',1,2,(SELECT id FROM customers WHERE phone='+251955666777'),DATE_SUB(CURDATE(),INTERVAL 3 DAY),DATE_SUB(CURDATE(),INTERVAL 2 DAY),1,'checked_out',2500,'',DATE_SUB(NOW(),INTERVAL 3 DAY));

UPDATE rooms SET status='occupied' WHERE id IN (1,3);
UPDATE rooms SET status='cleaning' WHERE id=2;
