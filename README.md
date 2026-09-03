# Hospitality Management System

Runnable PHP 8.2 + MySQL 8 hospitality platform for hotels, restaurants, cafés, bars and clubs.

## Included
- Hotel rooms, room types, reservations, check-in/out-ready reservation workflow
- Restaurant/café/bar POS
- QR digital menu
- Kitchen display
- Delivery orders and driver assignment
- Payment abstraction with Cash, Chapa-style and Telebirr-style adapters
- REST API
- Bootstrap admin dashboard
- Inventory/products
- Users/roles
- Seed data

## Requirements
- PHP >= 8.2
- MySQL >= 8.0 or MariaDB >= 10.6
- PDO MySQL extension
- Apache/Nginx with URL rewriting

## Installation
1. Create a MySQL database:
   `CREATE DATABASE hospitality CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
2. Copy `.env.example` to `.env` and set your DB credentials:
   `copy .env.example .env`  then edit `.env`
   (the app automatically loads `.env` — edit `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`).
3. Import `database/schema.sql`.
4. Import `database/seed.sql`.
5. Point the web server document root to `public/`.
6. Make `public/uploads` writable if you add images.
7. Open `public/` in the browser.

> Note: the DB import must preserve UTF-8. On Windows use the command line client
> with `--default-character-set=utf8mb4`, or import via phpMyAdmin.

Default accounts:
- admin@example.com / password
- manager@example.com / password
- cashier@example.com / password

Change these passwords immediately in production.

## API
Base URL: `/api.php`

Examples:
- `GET /api.php?action=menu&branch_id=1`
- `POST /api.php?action=orders`
- `GET /api.php?action=kitchen`
- `GET /api.php?action=rooms`
- `GET /api.php?action=dashboard`

For POST requests send JSON.

## QR menu
Open:
`/menu.php?branch=1&table=1`

Generate/print QR codes using any QR encoder pointing to that URL. The system also displays the QR target URL in the admin menu.

## Payments
`app/Services/PaymentService.php` defines the gateway contract.
Adapters:
- CashGateway
- ChapaGateway (sample HTTP integration)
- TelebirrGateway (sample interface)

Set credentials in environment variables before using real gateways.

## Production notes
This is a functional starter/reference implementation. Before production:
- enable HTTPS
- use strong unique passwords
- move secrets to environment variables
- configure real payment credentials
- validate payment webhooks against provider signatures
- add rate limiting/WAF
- configure backups and monitoring
