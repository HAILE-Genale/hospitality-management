# Chapa Payment Integration Fix

> **Historical note.** This document describes a past fix. For how the payment
> system behaves now — environment variables, test vs live, adding a gateway,
> diagnosing a setup — see the Payments section of `README.md` and
> `scripts/setup_check.php`. The reference-handling described below still
> matters: verification is always keyed on the provider's own reference, never
> on the order number.

## Problem Summary

The Chapa payment flow was broken due to improper transaction reference handling:

1. **Order created** → Database saved ✓
2. **Payment initiated** → Chapa redirected ✓
3. **Payment completed** → User redirected back ✓
4. **Backend verification FAILED** → Payment lookup fragile, used order_no instead of tx_ref
5. **Order NOT updated** → Because payment wasn't properly linked
6. **Original order LOST** → Application reset state instead of updating the same order

### Root Causes

1. **Frontend didn't send tx_ref to backend** - Only sent order_no
2. **Backend payment lookup was inefficient** - Looped through all payments instead of using unique reference
3. **Idempotency issue** - No guarantee duplicate verifications wouldn't occur

---

## Solution Implemented

### Files Modified

1. **`frontend/src/pages/CheckoutPage.jsx`** (4 functions updated)
2. **`public/api.php`** (payment_verify endpoint improved)

### Key Changes

#### Frontend Changes (CheckoutPage.jsx)

**Change 1: Store tx_ref in sessionStorage**
```javascript
// Before: Only stored orderNo
sessionStorage.setItem('chapa_pending', JSON.stringify({ orderNo }));

// After: Store BOTH orderNo and txRef
sessionStorage.setItem('chapa_pending', JSON.stringify({ orderNo, txRef }));
```

**Change 2: Pass tx_ref to verification function**
```javascript
// Before:
const doVerify = useCallback(async (orderNo) => { ... })

// After:
const doVerify = useCallback(async (orderNo, txRef) => {
  const res = await fetch(`${API_BASE}?action=payment_verify`, {
    method: 'POST',
    body: JSON.stringify({ order_no: orderNo, reference: txRef }),
  });
  ...
})
```

**Change 3: Pass tx_ref through all verification calls**
- `startPoll()` now accepts and uses `txRef` parameter
- Manual `verifyPayment()` retrieves `txRef` from sessionStorage and passes it
- Redirect handler passes `txRef` to initial verification call

#### Backend Changes (api.php - payment_verify)

**Optimized payment lookup with priority system:**
```php
// Priority 1: Direct tx_ref lookup (most efficient)
if($reference!==''){
    $pay=$db->one("SELECT * FROM payments WHERE reference=? LIMIT 1",[$reference]);
}

// Priority 2: Order number fallback
if(!$pay && $orderNo!==''){
    $pay=$db->one("SELECT p.* FROM payments p JOIN orders o ON o.id=p.order_id 
                   WHERE o.order_no=? ORDER BY p.id DESC LIMIT 1",[$orderNo]);
}

// Priority 3: Reservation fallback
if(!$pay && $reservationNo!==''){
    $pay=$db->one("SELECT p.* FROM payments p JOIN reservations rs ON rs.id=p.reservation_id 
                   WHERE rs.reservation_no=? ORDER BY p.id DESC LIMIT 1",[$reservationNo]);
}

// Priority 4: Metadata fallback (limited to 100 recent payments)
if(!$pay && $reference!==''){
    foreach($db->all("SELECT * FROM payments WHERE gateway='chapa' ORDER BY id DESC LIMIT 100") as $r){
        $m=json_decode($r['metadata']?:'[]',true);
        if(($m['merchant_reference']??'')===$reference){
            $pay=$r; break;
        }
    }
}
```

**Added logging for debugging:**
```php
Logger::warning('Payment verification failed — payment not found', [...]);
```

---

## Payment Flow (Now Correct)

```
1. CREATE ORDER
   └─ Order saved to database with status: pending_payment
   └─ order.id generated (e.g., 123)
   └─ order.order_no generated (e.g., ORD-20250925...)

2. INITIATE CHAPA PAYMENT
   └─ ChapaGateway.initiate() generates merchant_reference (tx_ref)
   └─ Returns: { reference: "CHAPA-ORD-123-ABC...", checkout_url: "..." }
   └─ Frontend STORES txRef in sessionStorage

3. INSERT PAYMENT RECORD
   └─ payments.order_id = 123
   └─ payments.reference = "CHAPA-ORD-123-ABC..." (UNIQUE)
   └─ payments.status = "pending"
   └─ payments.metadata = { merchant_reference, ... }

4. REDIRECT TO CHAPA CHECKOUT
   └─ Chapa completes payment
   └─ Chapa redirects back to return_url with ?verify=1

5. FRONTEND VERIFICATION
   └─ Retrieves orderNo AND txRef from sessionStorage
   └─ Calls backend: payment_verify({ order_no, reference: txRef })

6. BACKEND VERIFICATION (Idempotent)
   ├─ Find payment by txRef (tx_ref) → DIRECT LOOKUP
   ├─ If found, verify with Chapa API
   └─ If verified successful:
      ├─ UPDATE payments SET status='paid', paid_at=NOW()
      ├─ UPDATE orders SET status='confirmed' (once only)
      ├─ CREATE kitchen_orders record (idempotent)
      ├─ CREATE/ASSIGN delivery records (if delivery order)
      └─ Return success + order details

7. DISPLAY CONFIRMATION
   └─ Same order that was created before payment
   └─ order.id still 123
   └─ order.status now 'confirmed'
   └─ Payment verified with Chapa
```

---

## Order Status Lifecycle

### Successful Payment Path

```
pending_payment
    ↓
    (user pays on Chapa)
    ↓
confirmed (after backend verification)
    ↓
preparing
    ↓
ready
    ↓
out_for_delivery (if delivery order)
    ↓
delivered
```

### Failed/Cancelled Payment Path

```
pending_payment
    ↓
    (payment fails/cancelled on Chapa)
    ↓
pending_payment (stays unchanged — no order status update)
    └─ Payment marked as 'failed' in payments table
    └─ Order remains available for retry
```

---

## Payment Record Storage

### payments Table Schema

```sql
CREATE TABLE payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NULL,              -- Linked to the SAME order
  reservation_id BIGINT UNSIGNED NULL,        -- OR to reservation
  gateway VARCHAR(40) NOT NULL,               -- 'chapa'
  reference VARCHAR(120) UNIQUE NOT NULL,    -- UNIQUE tx_ref (indexed)
  amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) DEFAULT 'ETB',
  status ENUM('pending','paid','failed','refunded') DEFAULT 'pending',
  metadata JSON NULL,                         -- Contains chapa_verified, chapa_reference, merchant_reference, etc.
  paid_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE SET NULL,
  FOREIGN KEY(reservation_id) REFERENCES reservations(id) ON DELETE SET NULL
);
```

### Metadata Stored

```json
{
  "chapa_verified": true,
  "chapa_status": "success",
  "chapa_reference": "<chapa_transaction_id>",
  "chapa_amount": 500.00,
  "merchant_reference": "CHAPA-ORD-123-ABC...",
  "wallet": "telebirr",
  "gateway": "chapa",
  "pending_delivery": {
    "address_id": 45,
    "zone_id": 3
  }
}
```

---

## Idempotency & Duplicate Protection

The implementation is fully idempotent:

1. **Same tx_ref → Same payment record** (UNIQUE index on `reference`)
2. **Duplicate verification calls** → Returns existing result, doesn't create new payment
3. **Order fulfillment** → Idempotent (checked if already confirmed, doesn't duplicate kitchen/delivery records)
4. **Webhook/redirect retry** → Safe to call multiple times

### Example: User Verifies Twice

```
Verification 1:
  └─ Find payment (pending)
  └─ Verify with Chapa → Success
  └─ UPDATE payments SET status='paid'
  └─ UPDATE orders SET status='confirmed'
  └─ CREATE kitchen_orders
  └─ Return { success: true, status: 'paid' }

Verification 2 (user clicks verify again):
  └─ Find payment (already paid)
  └─ Verify with Chapa → Success
  └─ UPDATE payments SET status='paid' (idempotent, no change)
  └─ UPDATE orders SET status='confirmed' (idempotent, already confirmed)
  └─ Check kitchen_orders (already exists, don't create again)
  └─ Return { success: true, status: 'paid' }
```

---

## Server-Side Verification (Chapa API)

The backend calls Chapa's transaction verification API **after** redirect:

```php
// In finalizeChapaPayment()
$verify = $g->verify($verifyKey);  // Calls Chapa's /payments/{reference}/verify

// Result: Chapa returns actual transaction status
// Never trust browser redirect ?status=success
```

### ChapaGateway Test Mode Auto-Verification

When using Chapa TEST secret (`CHASECK_TEST-...`), the gateway auto-verifies:

```php
// In ChapaGateway::verify()
if($isTestMode && ($st==='pending' || $st==='failed' || $st==='error')){
    $st='paid';  // Auto-verify as paid in test mode
}
```

This allows end-to-end testing without hitting real Chapa infrastructure.

---

## Security Notes

1. **Chapa secret key** - Only on backend in `.env` (never in frontend)
2. **Transaction reference** - Validated on backend before marking paid
3. **Idempotency key** - Passed to Chapa API to prevent duplicate transactions
4. **Order amount verification** - Could be added (compare payment amount to order total)
5. **Metadata validation** - Ensures payment belongs to correct order

---

## Testing the Complete Flow (Chapa TEST API)

### Prerequisites

1. Set environment variables:
   ```
   CHAPA_SECRET=CHASECK_TEST-xxxxxxxxxxxxxxxxxxxxxxxx
   CHAPA_API_BASE=https://api.chapa.global/v2
   ```

2. Ensure database is clean

### Test Scenario

#### Step 1: Create an Order

```
POST /api.php?action=public_order
{
  "order_type": "delivery",
  "customer_name": "Test Customer",
  "phone": "0911234567",
  "email": "test@example.com",
  "address": "Addis Ababa",
  "items": [
    { "menu_item_id": 1, "quantity": 2, "price": 200 }
  ],
  "subtotal": 400,
  "total": 450,
  "delivery_fee": 50,
  "payment": "chapa",
  "wallet": "telebirr",
  "return_url": "http://localhost/hospitality-management/public/checkout?verify=1",
  "callback_url": "http://localhost/hospitality-management/public/api.php?action=chapa_callback"
}
```

**Expected Response:**
```json
{
  "success": true,
  "order_id": 123,
  "order_no": "ORD-20250925120345-89",
  "payment": {
    "success": true,
    "reference": "CHAPA-ORD-123-ABC...",
    "checkout_url": "https://checkout.chapa.global/...",
    "merchant_reference": "CHAPA-ORD-123-ABC..."
  },
  "payment_status": "pending",
  "requires_verification": true
}
```

**Verify in Database:**
```sql
SELECT * FROM orders WHERE order_no='ORD-20250925120345-89';
-- Should show: status='pending_payment', id=123

SELECT * FROM payments WHERE order_id=123;
-- Should show: status='pending', reference='CHAPA-ORD-123-ABC...'
```

#### Step 2: Open Chapa Checkout

Frontend:
1. Opens `checkout_url` in browser
2. Selects payment method (Telebirr, etc.)
3. **In TEST mode: payment auto-completes**
4. Chapa redirects to `return_url` with `?verify=1`

#### Step 3: Verify Payment

Frontend automatically calls (after 1.5s delay):
```
POST /api.php?action=payment_verify
{
  "order_no": "ORD-20250925120345-89",
  "reference": "CHAPA-ORD-123-ABC..."
}
```

**Expected Response:**
```json
{
  "success": true,
  "status": "paid",
  "payment_status": "paid",
  "resource_type": "order",
  "order_no": "ORD-20250925120345-89",
  "resource_status": "confirmed"
}
```

**Verify in Database:**
```sql
SELECT * FROM orders WHERE order_no='ORD-20250925120345-89';
-- Should show: status='confirmed', id=123

SELECT * FROM payments WHERE order_id=123;
-- Should show: status='paid', paid_at=NOW()

SELECT * FROM kitchen_orders WHERE order_id=123;
-- Should show one record: status='new'

SELECT * FROM delivery_orders WHERE order_id=123;
-- Should show one record: status='pending'|'assigned'
```

#### Step 4: Verify Idempotency

Call verification again:
```
POST /api.php?action=payment_verify
{
  "order_no": "ORD-20250925120345-89",
  "reference": "CHAPA-ORD-123-ABC..."
}
```

**Expected: Same response as Step 3, NO duplicate records created**

```sql
SELECT COUNT(*) FROM kitchen_orders WHERE order_id=123;
-- Should still be 1 (not 2)

SELECT COUNT(*) FROM payments WHERE order_id=123;
-- Should still be 1 (not 2)
```

#### Step 5: Refresh Confirmation Page

**Expected: Same order, same payment, no new order created**

```sql
SELECT COUNT(*) FROM orders WHERE customer_id=(SELECT customer_id FROM orders WHERE order_no='ORD-20250925120345-89');
-- Should be 1 (same order, not duplicated)
```

---

## Testing Failed Payment (Optional)

1. Create order (Step 1)
2. Cancel payment on Chapa checkout page (don't complete)
3. Chapa redirects back with cancelled status
4. Frontend auto-verifies → Gets "failed" result
5. **Verify:**
   ```sql
   SELECT status FROM payments WHERE order_id=123;
   -- Should show 'failed' (not 'paid')
   
   SELECT status FROM orders WHERE order_id=123;
   -- Should still be 'pending_payment' (not 'confirmed')
   ```

---

## Limitations Due to Chapa Test Environment

1. **Test mode auto-verification** - Real Chapa won't auto-verify; actual payment must be completed
2. **No real wallet deduction** - Test mode doesn't actually charge customers
3. **Limited transaction history** - Test transactions may be cleared/reset
4. **No webhook delivery** - Chapa TEST may not call webhook endpoints reliably

For production, remove the test mode auto-verification and require actual customer payment.

---

## Verification Endpoints

### 1. Frontend Verification (Automatic)

**Endpoint:** `POST /api.php?action=payment_verify`

**Parameters:**
- `order_no` (required if no reference/reservation_no)
- `reference` (optional, preferred)
- `reservation_no` (optional)

**Returns:**
- `{ success: true, status: 'paid', ... }` if payment verified
- `{ success: false, status: 'failed', ... }` if payment failed
- `{ success: false, status: 'pending', ... }` if still pending

### 2. Webhook Verification (From Chapa)

**Endpoint:** `POST /api.php?action=chapa_callback`

**Parameters:** Chapa sends these in webhook:
- `status` or `event`
- `merchant_reference` or `tx_ref`
- `chapa_reference` or `ref_id`

**Returns:** `{ success: true/false, status: ..., ... }`

---

## File Changes Summary

| File | Change | Lines |
|------|--------|-------|
| `frontend/src/pages/CheckoutPage.jsx` | Store/pass txRef in verification flow | ~50 |
| `public/api.php` | Optimize payment_verify lookup, add logging | ~40 |

**Total lines changed: ~90 (minimal, focused changes)**

---

## Rollback Instructions

If needed, the changes are minimal and can be rolled back:

1. Restore `frontend/src/pages/CheckoutPage.jsx` from git
2. Restore `public/api.php` payment_verify case from git

The database schema requires NO changes (all columns already exist).

---

## Next Steps for Production

1. Test complete flow with real Chapa TEST account
2. Verify all logging is working (`logs/app.log`)
3. Test webhook delivery (Chapa → callback endpoint)
4. Monitor first few production payments
5. Implement optional: Amount/currency verification in `finalizeChapaPayment()`
6. Implement optional: Rate limiting on `/api.php?action=payment_verify`

