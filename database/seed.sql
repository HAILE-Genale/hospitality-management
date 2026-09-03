INSERT INTO roles(name) VALUES ('Administrator'),('Manager'),('Cashier'),('Kitchen'),('Driver');
INSERT INTO businesses(name,legal_name,phone,email,address) VALUES ('Demo Hospitality Group','Demo Hospitality Group PLC','+251900000000','admin@example.com','Addis Ababa, Ethiopia');
INSERT INTO branches(business_id,name,phone,address,currency) VALUES (1,'Main Branch','+251900000000','Addis Ababa','ETB');
INSERT INTO users(branch_id,role_id,name,email,password_hash) VALUES
(1,1,'System Administrator','admin@example.com', '$2y$10$O5dgWLD5rKUsj0bLsqSPROvaGkdCVScxEKQHdd5XSt5exOMs.cA2S'),
(1,2,'Branch Manager','manager@example.com', '$2y$10$O5dgWLD5rKUsj0bLsqSPROvaGkdCVScxEKQHdd5XSt5exOMs.cA2S'),
(1,3,'Cashier','cashier@example.com', '$2y$10$O5dgWLD5rKUsj0bLsqSPROvaGkdCVScxEKQHdd5XSt5exOMs.cA2S'),
(1,4,'Kitchen Staff','kitchen@example.com', '$2y$10$O5dgWLD5rKUsj0bLsqSPROvaGkdCVScxEKQHdd5XSt5exOMs.cA2S'),
(1,5,'Delivery Driver','driver@example.com', '$2y$10$O5dgWLD5rKUsj0bLsqSPROvaGkdCVScxEKQHdd5XSt5exOMs.cA2S');
INSERT INTO room_types(branch_id,name,description,capacity,price) VALUES (1,'Standard Room','Comfortable standard room',2,2500),(1,'Deluxe Room','Deluxe room',2,4200);
INSERT INTO rooms(branch_id,room_type_id,room_no) VALUES (1,1,'101'),(1,1,'102'),(1,2,'201'),(1,2,'202');
INSERT INTO restaurants(branch_id,name,type) VALUES (1,'Main Restaurant','restaurant'),(1,'Main Café','cafe'),(1,'Sky Bar','bar');
INSERT INTO dining_tables(branch_id,name,seats) VALUES (1,'T1',2),(1,'T2',4),(1,'T3',4),(1,'T4',6);
INSERT INTO menu_categories(branch_id,name,sort_order) VALUES (1,'Breakfast',1),(1,'Main Meals',2),(1,'Coffee',3),(1,'Drinks',4),(1,'Desserts',5);
INSERT INTO menu_items(branch_id,category_id,name,description,price) VALUES
(1,1,'Full Breakfast','Eggs, bread, fruit and coffee',450),
(1,2,'Beef Burger','Beef burger with fries',650),
(1,2,'Chicken Pasta','Creamy chicken pasta',700),
(1,3,'Macchiato','Ethiopian-style macchiato',120),
(1,3,'Cappuccino','Espresso with steamed milk',180),
(1,4,'Fresh Juice','Seasonal fresh juice',200),
(1,5,'Cheesecake','House cheesecake',350);
INSERT INTO delivery_zones(branch_id,name,fee) VALUES (1,'Zone A',100),(1,'Zone B',180);
INSERT INTO delivery_drivers(branch_id,name,phone,status) VALUES (1,'Demo Driver','+251911111111','available');
INSERT INTO products(branch_id,name,unit,stock_qty,reorder_level,cost_price) VALUES (1,'Beef','kg',50,10,700),(1,'Coffee','kg',20,5,900),(1,'Bread','pcs',100,20,20);
