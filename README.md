# Hospitality Management System

Runnable PHP 8.2 + MySQL 8 hospitality platform for hotels, restaurants, cafés, bars and clubs.

## Included
- Hotel rooms, room types, reservations, check-in/out-ready reservation workflow
- Restaurant/café/bar POS
- QR digital menu
- Kitchen display
- Delivery orders and driver assignment
- Payment abstraction with Cash and Chapa adapters, driven entirely from `.env`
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
Every online payment is driven from `.env` — no PHP edits, and no rebuild, to
change gateways, keys, currency, or the site address.

Check the current state at any time, either by logging in as admin/manager and
opening **Settings -> Payment Gateways -> Check environment**, or from a
terminal:

```
php scripts/setup_check.php
```

It reports every setting in plain language and says exactly what is missing or
wrong (`.env` absent, database unreachable, no keys, HTTPS off, sandbox keys
still in place, Chapa unreachable).

### Going live
1. Set `APP_URL` to the real https address. Chapa's return and callback URLs
   are derived from it automatically, so this is normally the only change.
2. Paste the LIVE keys from <https://dashboard.chapa.co> into `CHAPA_SECRET`
   and `CHAPA_PUBLIC_KEY` in `.env`. Sandbox keys start with `CHASECK_TEST` /
   `CHAPUBK_TEST`; the app detects them and refuses to present itself as live.
3. Re-run `php scripts/setup_check.php` until it reports no warnings.

Leave the keys blank instead and the site still works — customers are offered
cash only, and the online options stay hidden. A half-finished setup can never
take a customer half way through a payment.

Test payments before going live with the sandbox number `0900123456`
(OTP `12345`). No real money moves.

### Adding another gateway
One class per file in `app/Services`, matching the autoloader:
`PaymentGateway.php` (the contract), `CashGateway.php`, `ChapaGateway.php`,
`TelebirrGateway.php`. `PaymentService.php` is the facade the API talks to.
Implement `isConfigured()` and register the code in `PaymentService::gateway()`
and `gatewayReady()`; the API and the UI then pick it up automatically.

`TelebirrGateway` is a deliberate placeholder: Telebirr is already reachable
through Chapa's Telebirr wallets, so it reports itself as not configured rather
than failing at the payment step.

### Layout of the payment code
- `app/Core/Config.php` — loads `.env` and exposes config by dot-path.
- `config/config.php` — the single source of truth for app, DB and payment settings.
- `app/Core/ConfigStatus.php` — the diagnostics shown by the CLI and the admin panel.
- `public/api.php` — `payment_config` (browser-safe), `payment_health` (admin/manager),
  `chapa_wallets`, `payment`, `payment_verify`, `chapa_callback`.

The secret key, the encryption key and the sandbox OTP are never sent to the
browser. `payment_health` returns 401 unless you are signed in as an
administrator or manager.

## Production notes
Before production:
- enable HTTPS and set `APP_URL` to the https address
- use strong unique passwords
- use live Chapa keys, and re-run `scripts/setup_check.php`
- add rate limiting/WAF
- configure backups and monitoring
