-- Rich demo dataset for Reports (done vs remaining) & Dashboard.
-- Deterministic (seeded pseudo-random). Idempotent: safe to re-run.
SET FOREIGN_KEY_CHECKS=0;

DELETE FROM delivery_orders WHERE order_id IN (SELECT id FROM orders WHERE order_no LIKE 'ORD-BULK-%');
DELETE FROM order_items    WHERE order_id IN (SELECT id FROM orders WHERE order_no LIKE 'ORD-BULK-%');
DELETE FROM kitchen_orders WHERE order_id IN (SELECT id FROM orders WHERE order_no LIKE 'ORD-BULK-%');
DELETE FROM payments       WHERE reference LIKE 'BULK-%';
DELETE FROM expenses       WHERE id > 4;
DELETE FROM reservations   WHERE reservation_no LIKE 'RSV-BULK-%';
DELETE FROM orders         WHERE order_no LIKE 'ORD-BULK-%';
DELETE FROM inventory_transactions WHERE notes LIKE 'BULK-%';
DELETE FROM audit_logs     WHERE details LIKE '%seed%' OR action LIKE 'Seed:%';
SET FOREIGN_KEY_CHECKS=1;

-- ---- Bulk orders ----
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-001',1,NULL,1,'dine_in','cancelled',1100,165,0,1265,'BULK seed', DATE_SUB(NOW(), INTERVAL 541 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-002',1,NULL,1,'dine_in','cancelled',2460,369,0,2829,'BULK seed', DATE_SUB(NOW(), INTERVAL 593 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-003',1,NULL,1,'dine_in','served',2600,390,0,2990,'BULK seed', DATE_SUB(NOW(), INTERVAL 201 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-004',1,NULL,1,'dine_in','served',2420,363,0,2783,'BULK seed', DATE_SUB(NOW(), INTERVAL 97 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-005',1,NULL,1,'dine_in','served',450,67.5,0,517.5,'BULK seed', DATE_SUB(NOW(), INTERVAL 577 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-006',1,NULL,1,'dine_in','served',1760,264,0,2024,'BULK seed', DATE_SUB(NOW(), INTERVAL 581 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-007',1,NULL,1,'dine_in','cancelled',3760,564,0,4324,'BULK seed', DATE_SUB(NOW(), INTERVAL 345 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-008',1,NULL,1,'dine_in','new',2000,300,0,2300,'BULK seed', DATE_SUB(NOW(), INTERVAL 641 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-009',1,NULL,1,'dine_in','new',2700,405,0,3105,'BULK seed', DATE_SUB(NOW(), INTERVAL 545 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-010',1,NULL,1,'dine_in','served',400,60,0,460,'BULK seed', DATE_SUB(NOW(), INTERVAL 529 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-011',1,NULL,1,'dine_in','served',2290,343.5,0,2633.5,'BULK seed', DATE_SUB(NOW(), INTERVAL 61 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-012',1,NULL,1,'dine_in','served',1480,222,0,1702,'BULK seed', DATE_SUB(NOW(), INTERVAL 49 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-013',1,NULL,1,'dine_in','served',920,138,0,1058,'BULK seed', DATE_SUB(NOW(), INTERVAL 633 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-014',1,NULL,1,'dine_in','cancelled',710,106.5,0,816.5,'BULK seed', DATE_SUB(NOW(), INTERVAL 109 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-015',1,NULL,1,'dine_in','new',1960,294,0,2254,'BULK seed', DATE_SUB(NOW(), INTERVAL 673 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-016',1,NULL,1,'dine_in','served',1940,291,0,2231,'BULK seed', DATE_SUB(NOW(), INTERVAL 201 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-017',1,NULL,1,'dine_in','served',1420,213,0,1633,'BULK seed', DATE_SUB(NOW(), INTERVAL 109 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-018',1,NULL,1,'dine_in','new',1010,151.5,0,1161.5,'BULK seed', DATE_SUB(NOW(), INTERVAL 593 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-019',1,NULL,1,'dine_in','served',1840,276,0,2116,'BULK seed', DATE_SUB(NOW(), INTERVAL 397 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-020',1,NULL,1,'dine_in','new',1000,150,0,1150,'BULK seed', DATE_SUB(NOW(), INTERVAL 113 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-021',1,NULL,1,'dine_in','cancelled',180,27,0,207,'BULK seed', DATE_SUB(NOW(), INTERVAL 1 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-022',1,NULL,1,'dine_in','served',700,105,0,805,'BULK seed', DATE_SUB(NOW(), INTERVAL 685 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-023',1,NULL,1,'dine_in','new',2450,367.5,0,2817.5,'BULK seed', DATE_SUB(NOW(), INTERVAL 397 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-024',1,NULL,1,'dine_in','cancelled',3450,517.5,0,3967.5,'BULK seed', DATE_SUB(NOW(), INTERVAL 245 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-025',1,NULL,1,'dine_in','new',360,54,0,414,'BULK seed', DATE_SUB(NOW(), INTERVAL 53 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-026',1,NULL,1,'dine_in','cancelled',700,105,0,805,'BULK seed', DATE_SUB(NOW(), INTERVAL 149 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-027',1,NULL,1,'dine_in','new',1400,210,0,1610,'BULK seed', DATE_SUB(NOW(), INTERVAL 197 HOUR) );
INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,delivery_fee,total,notes,created_at) VALUES ( 'ORD-BULK-028',1,NULL,1,'dine_in','new',600,90,0,690,'BULK seed', DATE_SUB(NOW(), INTERVAL 345 HOUR) );

-- ---- Items ----
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-001'),1,2,450,900);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-001'),6,1,200,200);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-002'),4,3,120,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-002'),3,3,700,2100);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-003'),1,3,450,1350);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-003'),6,1,200,200);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-003'),7,3,350,1050);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-004'),1,2,450,900);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-004'),4,1,120,120);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-004'),3,2,700,1400);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-005'),1,1,450,450);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-006'),5,2,180,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-006'),3,2,700,1400);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-007'),2,2,650,1300);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-007'),3,3,700,2100);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-007'),5,2,180,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-008'),6,3,200,600);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-008'),3,2,700,1400);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-009'),1,2,450,900);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-009'),1,1,450,450);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-009'),1,3,450,1350);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-010'),6,1,200,200);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-010'),6,1,200,200);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-011'),4,2,120,240);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-011'),3,2,700,1400);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-011'),2,1,650,650);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-012'),2,2,650,1300);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-012'),5,1,180,180);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-013'),6,2,200,400);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-013'),6,2,200,400);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-013'),4,1,120,120);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-014'),7,1,350,350);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-014'),4,3,120,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-015'),4,3,120,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-015'),3,1,700,700);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-015'),1,2,450,900);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-016'),5,2,180,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-016'),3,2,700,1400);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-016'),5,1,180,180);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-017'),7,2,350,700);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-017'),4,3,120,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-017'),4,3,120,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-018'),4,3,120,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-018'),2,1,650,650);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-019'),5,1,180,180);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-019'),4,3,120,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-019'),2,2,650,1300);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-020'),4,1,120,120);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-020'),5,1,180,180);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-020'),3,1,700,700);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-021'),5,1,180,180);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-022'),3,1,700,700);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-023'),7,3,350,1050);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-023'),3,2,700,1400);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-024'),3,3,700,2100);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-024'),7,2,350,700);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-024'),2,1,650,650);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-025'),5,2,180,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-026'),7,2,350,700);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-027'),3,2,700,1400);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-028'),5,2,180,360);
INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-028'),4,2,120,240);

-- ---- Kitchen ----
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-001'),'served');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-002'),'served');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-003'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-004'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-005'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-006'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-007'),'served');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-008'),'new');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-009'),'new');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-010'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-011'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-012'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-013'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-014'),'served');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-015'),'new');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-016'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-017'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-018'),'new');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-019'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-020'),'new');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-021'),'served');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-022'),'ready');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-023'),'new');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-024'),'served');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-025'),'new');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-026'),'served');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-027'),'new');
INSERT INTO kitchen_orders(order_id,status) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-028'),'new');

-- ---- Delivery sub-rows ----
-- (none)

-- ---- Payments ----
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-003'),'cash','BULK-003',2990,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 201 HOUR), INTERVAL 53 MINUTE),DATE_SUB(NOW(), INTERVAL 201 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-004'),'telebirr','BULK-004',2783,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 97 HOUR), INTERVAL 13 MINUTE),DATE_SUB(NOW(), INTERVAL 97 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-005'),'telebirr','BULK-005',517.5,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 577 HOUR), INTERVAL 45 MINUTE),DATE_SUB(NOW(), INTERVAL 577 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-006'),'cash','BULK-006',2024,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 581 HOUR), INTERVAL 21 MINUTE),DATE_SUB(NOW(), INTERVAL 581 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-010'),'chapa','BULK-010',460,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 529 HOUR), INTERVAL 37 MINUTE),DATE_SUB(NOW(), INTERVAL 529 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-011'),'chapa','BULK-011',2633.5,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 61 HOUR), INTERVAL 37 MINUTE),DATE_SUB(NOW(), INTERVAL 61 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-012'),'cash','BULK-012',1702,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 49 HOUR), INTERVAL 37 MINUTE),DATE_SUB(NOW(), INTERVAL 49 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-013'),'chapa','BULK-013',1058,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 633 HOUR), INTERVAL 45 MINUTE),DATE_SUB(NOW(), INTERVAL 633 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-016'),'telebirr','BULK-016',2231,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 201 HOUR), INTERVAL 37 MINUTE),DATE_SUB(NOW(), INTERVAL 201 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-017'),'telebirr','BULK-017',1633,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 109 HOUR), INTERVAL 37 MINUTE),DATE_SUB(NOW(), INTERVAL 109 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-019'),'telebirr','BULK-019',2116,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 397 HOUR), INTERVAL 53 MINUTE),DATE_SUB(NOW(), INTERVAL 397 HOUR));
INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at,created_at) VALUES ((SELECT id FROM orders WHERE order_no='ORD-BULK-022'),'chapa','BULK-022',805,'ETB','paid','{"seed":1}',DATE_ADD(DATE_SUB(NOW(), INTERVAL 685 HOUR), INTERVAL 53 MINUTE),DATE_SUB(NOW(), INTERVAL 685 HOUR));

-- ---- Audit ----
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-001'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 541 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-002'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 593 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-003'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 201 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-004'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 97 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-005'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 577 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-006'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 581 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-007'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 345 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-008'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 641 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-009'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 545 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-010'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 529 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-011'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 61 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-012'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 49 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-013'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 633 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-014'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 109 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-015'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 673 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-016'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 201 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-017'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 109 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-018'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 593 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-019'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 397 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-020'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 113 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-021'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 1 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-022'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 685 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-023'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 397 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-024'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 245 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-025'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 53 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-026'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 149 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-027'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 197 HOUR));
INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,created_at) VALUES (1,'Seed:order created','order',(SELECT id FROM orders WHERE order_no='ORD-BULK-028'),'{"seed":1}',DATE_SUB(NOW(), INTERVAL 345 HOUR));

-- ---- Reservations ----
INSERT INTO reservations(reservation_no,branch_id,room_id,customer_id,check_in,check_out,adults,status,total,notes,created_at) VALUES
('RSV-BULK-001',1,4,(SELECT id FROM customers WHERE phone='+251933444555'),DATE_ADD(CURDATE(),INTERVAL 5 DAY),DATE_ADD(CURDATE(),INTERVAL 8 DAY),2,'confirmed',4200,'BULK seed',DATE_SUB(NOW(),INTERVAL 2 HOUR)),
('RSV-BULK-002',1,1,(SELECT id FROM customers WHERE phone='+251955666777'),DATE_SUB(CURDATE(),INTERVAL 6 DAY),DATE_SUB(CURDATE(),INTERVAL 4 DAY),1,'checked_out',2500,'BULK seed',DATE_SUB(NOW(),INTERVAL 7 DAY)),
('RSV-BULK-003',1,2,(SELECT id FROM customers WHERE phone='+251966777888'),DATE_SUB(CURDATE(),INTERVAL 2 DAY),DATE_ADD(CURDATE(),INTERVAL 1 DAY),1,'checked_in',2500,'BULK seed',DATE_SUB(NOW(),INTERVAL 2 DAY));

-- ---- Inventory usage ----
INSERT INTO inventory_transactions(product_id,type,quantity,notes,created_at) VALUES
(1,'sale',-12.5,'BULK-seed kitchen usage',DATE_SUB(NOW(),INTERVAL 5 DAY)),
(2,'sale',-6.0,'BULK-seed coffee usage',DATE_SUB(NOW(),INTERVAL 6 DAY)),
(3,'sale',-30.0,'BULK-seed bread usage',DATE_SUB(NOW(),INTERVAL 4 DAY)),
(1,'purchase',40.0,'BULK-seed restock',DATE_SUB(NOW(),INTERVAL 3 DAY));

UPDATE products SET stock_qty=(50-12.5+40) WHERE id=1;
UPDATE products SET stock_qty=(20-6.0)     WHERE id=2;
UPDATE products SET stock_qty=(100-30)     WHERE id=3;
