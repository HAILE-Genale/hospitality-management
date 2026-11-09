#!/bin/bash

# Chapa Payment Flow Test Script
# Usage: bash TEST_CHAPA_FLOW.sh

set -e

BASE_URL="http://localhost/hospitality-management/public"
API_BASE="$BASE_URL/api.php"

echo "════════════════════════════════════════════════════════"
echo "  CHAPA PAYMENT FLOW TEST"
echo "════════════════════════════════════════════════════════"

# Test 1: Create Order
echo ""
echo "[TEST 1] Creating order..."
ORDER_RESPONSE=$(curl -s -X POST "$API_BASE?action=public_order" \
  -H "Content-Type: application/json" \
  -d '{
    "order_type": "delivery",
    "customer_name": "Test Customer",
    "phone": "0911234567",
    "email": "test@example.com",
    "address": "Addis Ababa",
    "items": [
      {"menu_item_id": 1, "quantity": 2, "price": 200}
    ],
    "subtotal": 400,
    "total": 450,
    "delivery_fee": 50,
    "payment": "chapa",
    "wallet": "telebirr",
    "return_url": "'$BASE_URL'/checkout?verify=1",
    "callback_url": "'$API_BASE'?action=chapa_callback"
  }')

ORDER_ID=$(echo "$ORDER_RESPONSE" | jq -r '.order_id // empty')
ORDER_NO=$(echo "$ORDER_RESPONSE" | jq -r '.order_no // empty')
TX_REF=$(echo "$ORDER_RESPONSE" | jq -r '.payment.reference // empty')
CHECKOUT_URL=$(echo "$ORDER_RESPONSE" | jq -r '.payment.checkout_url // empty')

if [ -z "$ORDER_ID" ] || [ -z "$ORDER_NO" ]; then
  echo "❌ FAILED: Could not create order"
  echo "Response: $ORDER_RESPONSE"
  exit 1
fi

echo "✅ Order created:"
echo "   Order ID: $ORDER_ID"
echo "   Order No: $ORDER_NO"
echo "   TX Ref: $TX_REF"

# Test 2: Verify Payment Record Created
echo ""
echo "[TEST 2] Checking payment record in database..."
PAYMENT_STATUS=$(mysql -h localhost -u root -e "
  SELECT status FROM hospitality.payments WHERE order_id=$ORDER_ID LIMIT 1;
" 2>/dev/null | tail -1)

if [ "$PAYMENT_STATUS" != "pending" ]; then
  echo "❌ FAILED: Payment not created with pending status"
  exit 1
fi

echo "✅ Payment record exists with status: $PAYMENT_STATUS"

# Test 3: Verify Order Status
echo ""
echo "[TEST 3] Checking order status in database..."
ORDER_STATUS=$(mysql -h localhost -u root -e "
  SELECT status FROM hospitality.orders WHERE id=$ORDER_ID LIMIT 1;
" 2>/dev/null | tail -1)

if [ "$ORDER_STATUS" != "pending_payment" ]; then
  echo "❌ FAILED: Order status should be pending_payment, got $ORDER_STATUS"
  exit 1
fi

echo "✅ Order status: $ORDER_STATUS"

# Test 4: Simulate Chapa Redirect & Verify Payment
echo ""
echo "[TEST 4] Simulating payment verification..."
VERIFY_RESPONSE=$(curl -s -X POST "$API_BASE?action=payment_verify" \
  -H "Content-Type: application/json" \
  -d '{
    "order_no": "'$ORDER_NO'",
    "reference": "'$TX_REF'"
  }')

VERIFY_SUCCESS=$(echo "$VERIFY_RESPONSE" | jq -r '.success // empty')
VERIFY_STATUS=$(echo "$VERIFY_RESPONSE" | jq -r '.status // empty')

if [ "$VERIFY_SUCCESS" != "true" ] || [ "$VERIFY_STATUS" != "paid" ]; then
  echo "❌ FAILED: Payment verification failed"
  echo "Response: $VERIFY_RESPONSE"
  exit 1
fi

echo "✅ Payment verified as: $VERIFY_STATUS"

# Test 5: Verify Order Updated to Confirmed
echo ""
echo "[TEST 5] Checking order status after payment..."
ORDER_STATUS=$(mysql -h localhost -u root -e "
  SELECT status FROM hospitality.orders WHERE id=$ORDER_ID LIMIT 1;
" 2>/dev/null | tail -1)

if [ "$ORDER_STATUS" != "confirmed" ]; then
  echo "❌ FAILED: Order status should be confirmed, got $ORDER_STATUS"
  exit 1
fi

echo "✅ Order status updated to: $ORDER_STATUS"

# Test 6: Verify Kitchen Order Created
echo ""
echo "[TEST 6] Checking kitchen order record..."
KITCHEN_COUNT=$(mysql -h localhost -u root -e "
  SELECT COUNT(*) FROM hospitality.kitchen_orders WHERE order_id=$ORDER_ID;
" 2>/dev/null | tail -1)

if [ "$KITCHEN_COUNT" != "1" ]; then
  echo "❌ FAILED: Kitchen order not created (count=$KITCHEN_COUNT)"
  exit 1
fi

echo "✅ Kitchen order created: $KITCHEN_COUNT record(s)"

# Test 7: Verify Delivery Order Created (for delivery type)
echo ""
echo "[TEST 7] Checking delivery order record..."
DELIVERY_COUNT=$(mysql -h localhost -u root -e "
  SELECT COUNT(*) FROM hospitality.delivery_orders WHERE order_id=$ORDER_ID;
" 2>/dev/null | tail -1)

if [ "$DELIVERY_COUNT" != "1" ]; then
  echo "❌ FAILED: Delivery order not created (count=$DELIVERY_COUNT)"
  exit 1
fi

echo "✅ Delivery order created: $DELIVERY_COUNT record(s)"

# Test 8: Verify Idempotency
echo ""
echo "[TEST 8] Testing idempotency (verify same payment again)..."
VERIFY_RESPONSE2=$(curl -s -X POST "$API_BASE?action=payment_verify" \
  -H "Content-Type: application/json" \
  -d '{
    "order_no": "'$ORDER_NO'",
    "reference": "'$TX_REF'"
  }')

VERIFY_SUCCESS2=$(echo "$VERIFY_RESPONSE2" | jq -r '.success // empty')
VERIFY_STATUS2=$(echo "$VERIFY_RESPONSE2" | jq -r '.status // empty')

if [ "$VERIFY_SUCCESS2" != "true" ] || [ "$VERIFY_STATUS2" != "paid" ]; then
  echo "❌ FAILED: Second verification failed"
  exit 1
fi

# Check that no duplicate records were created
KITCHEN_COUNT2=$(mysql -h localhost -u root -e "
  SELECT COUNT(*) FROM hospitality.kitchen_orders WHERE order_id=$ORDER_ID;
" 2>/dev/null | tail -1)

DELIVERY_COUNT2=$(mysql -h localhost -u root -e "
  SELECT COUNT(*) FROM hospitality.delivery_orders WHERE order_id=$ORDER_ID;
" 2>/dev/null | tail -1)

if [ "$KITCHEN_COUNT2" != "1" ] || [ "$DELIVERY_COUNT2" != "1" ]; then
  echo "❌ FAILED: Duplicate records created (kitchen=$KITCHEN_COUNT2, delivery=$DELIVERY_COUNT2)"
  exit 1
fi

echo "✅ Idempotency verified: no duplicate records created"

# Summary
echo ""
echo "════════════════════════════════════════════════════════"
echo "  ALL TESTS PASSED ✅"
echo "════════════════════════════════════════════════════════"
echo ""
echo "Summary:"
echo "  Order ID:        $ORDER_ID"
echo "  Order Number:    $ORDER_NO"
echo "  TX Reference:    $TX_REF"
echo "  Final Status:    CONFIRMED"
echo ""
echo "Next steps:"
echo "  1. Check logs: tail -f logs/app.log"
echo "  2. View order in dashboard"
echo "  3. Test with real Chapa account when ready"
echo ""

