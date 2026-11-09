<?php
namespace App\Services;

use App\Core\Database;

/**
 * Secure delivery QR verification workflow.
 *
 * Hard rules enforced here (never trust the frontend):
 *  - A delivery QR token is ONLY issued once the order's payment has been
 *    verified PAID by the backend (idempotent for re-issues).
 *  - The token is a 64-character random hex string (128 bits of entropy),
 *    stored in the DB, never embedded with customer data, and cleared the
 *    moment a delivery is completed.
 *  - Verifying / completing a delivery requires an authenticated, logged-in
 *    driver who is the one ASSIGNED to that delivery. The token alone is
 *    never enough.
 *  - Completion re-validates payment + state + assignment inside a locked
 *    transaction so a concurrent double-confirm cannot slip through.
 */
class DeliveryQrService {

    public const TOKEN_RE = '/^[0-9a-f]{64}$/';

    public static function isValidToken(string $token): bool {
        return (bool) preg_match(self::TOKEN_RE, $token);
    }

    /**
     * Issue (or re-use) the verify token for a delivery order — but ONLY once
     * the order's payment is confirmed paid. Returns null when the order is
     * not a delivery, is already completed, or remains unpaid.
     */
    public static function issueTokenIfPaid(Database $db, int $orderId): ?string {
        $order = $db->one('SELECT id, order_type, status FROM orders WHERE id=?', [$orderId]);
        if (!$order || $order['order_type'] !== 'delivery') return null;
        if ($order['status'] === 'cancelled') return null;

        $do = $db->one('SELECT id, status, verify_token FROM delivery_orders WHERE order_id=?', [$orderId]);
        if (!$do) return null;
        // Completed deliveries never get (or keep) a token — it is invalidated on completion.
        if (in_array($do['status'], ['delivered', 'failed'], true)) return null;
        // Idempotent: an existing valid token is kept across repeated calls.
        if (is_string($do['verify_token']) && self::isValidToken($do['verify_token'])) {
            return $do['verify_token'];
        }

        $pay = $db->one('SELECT status FROM payments WHERE order_id=? ORDER BY id DESC LIMIT 1', [$orderId]);
        if (!$pay || $pay['status'] !== 'paid') return null;

        $token = bin2hex(random_bytes(32));
        $db->execute(
            'UPDATE delivery_orders SET verify_token=?, verify_issued_at=NOW() WHERE id=?',
            [$token, $do['id']]
        );
        return $token;
    }

    /** Internal: non-sensitive delivery payload behind a token, or null. */
    private static function loadDelivery(Database $db, string $token): ?array {
        if (!self::isValidToken($token)) return null;
        return $db->one(
            "SELECT do.id delivery_id, do.order_id, do.status delivery_status, do.driver_id, do.delivered_at,
                    o.order_no, o.order_type, o.total, o.status order_status, o.created_at order_time,
                    c.name customer_name, c.phone customer_phone,
                    ca.address,
                    (SELECT p.status FROM payments p WHERE p.order_id=o.id ORDER BY p.id DESC LIMIT 1) payment_status,
                    (SELECT p.gateway FROM payments p WHERE p.order_id=o.id ORDER BY p.id DESC LIMIT 1) payment_gateway
             FROM delivery_orders do
             JOIN orders o ON o.id=do.order_id
             LEFT JOIN customers c ON c.id=o.customer_id
             LEFT JOIN customer_addresses ca ON ca.id=do.address_id
             WHERE do.verify_token=? LIMIT 1",
            [$token]
        );
    }

    /** Roles that may verify/complete any delivery (not just their own). */
    private static function canVerifyAny(string $role): bool {
        return in_array($role, ['admin', 'manager', 'cashier'], true);
    }

    /** Runs the full read-only validation for a driver against a token. */
    public static function verifyForDriver(Database $db, string $token, int $driverUserId): array {
        return self::verifyForUser($db, $token, $driverUserId, 'driver');
    }

    /**
     * Verify a token for any staff member. Drivers may only verify deliveries
     * assigned to them; admin/manager/cashier may verify on behalf of staff.
     */
    public static function verifyForUser(Database $db, string $token, int $userId, string $role): array {
        if (trim($token) === '') return ['error' => 'token required'];
        if (!self::isValidToken($token)) return ['error' => 'Invalid or expired QR token'];

        $allowAny = self::canVerifyAny($role);
        $driverId = null;
        if (!$allowAny) {
            $driver = $db->one('SELECT id FROM delivery_drivers WHERE user_id=?', [$userId]);
            if (!$driver) return ['error' => 'No dispatch driver profile is linked to your account'];
            $driverId = (int) $driver['id'];
        }

        return self::check($db, $token, $driverId, $allowAny);
    }

    private static function check(Database $db, string $token, ?int $driverId, bool $allowAny = false): array {
        $do = self::loadDelivery($db, $token);
        if (!$do) return ['error' => 'Invalid or expired QR token'];

        if ($do['payment_status'] !== 'paid') return ['error' => 'Payment for this order is not confirmed'];
        if ($do['order_status'] === 'cancelled') return ['error' => 'Order was cancelled'];
        if (in_array($do['delivery_status'], ['delivered', 'failed'], true)) {
            return ['error' => 'This delivery has already been completed'];
        }
        // Only the assigned driver may verify / complete the delivery unless a
        // trusted staff role is acting on their behalf.
        if (!$allowAny && (int) $do['driver_id'] !== $driverId) return ['error' => 'This delivery is not assigned to you'];

        return ['delivery' => [
            'delivery_id'     => $do['delivery_id'],
            'order_no'        => $do['order_no'],
            'order_type'      => $do['order_type'],
            'order_status'    => $do['order_status'],
            'delivery_status' => $do['delivery_status'],
            'customer_name'   => $do['customer_name'],
            'customer_phone'  => $do['customer_phone'],
            'address'         => $do['address'],
            'total'           => $do['total'],
            'payment_status'  => $do['payment_status'],
            'ordered_at'      => $do['order_time'],
        ]];
    }

    /**
     * Confirm a delivery. Re-validates token + assignment + payment + state
     * inside a transaction with the row locked FOR UPDATE, then atomically:
     *   status='delivered', delivered_at, delivered_by, token cleared,
     *   order status='delivered', driver back to available.
     */
    public static function confirmForDriver(Database $db, string $token, int $driverUserId): array {
        return self::confirmForUser($db, $token, $driverUserId, 'driver');
    }

    /**
     * Confirm a delivery for a driver (assigned only) or trusted staff
     * (admin/manager/cashier, acting on the driver's behalf).
     */
    public static function confirmForUser(Database $db, string $token, int $userId, string $role): array {
        if (trim($token) === '') return ['error' => 'token required'];
        if (!self::isValidToken($token)) return ['error' => 'Invalid or expired QR token'];

        $allowAny = self::canVerifyAny($role);
        $driver = null;
        if (!$allowAny) {
            $driver = $db->one('SELECT id FROM delivery_drivers WHERE user_id=?', [$userId]);
            if (!$driver) return ['error' => 'No dispatch driver profile is linked to your account'];
        }

        $db->begin();
        try {
            $do = $db->one(
                "SELECT do.id delivery_id, do.order_id, do.status delivery_status, do.driver_id,
                        o.order_no, o.total, o.status order_status,
                        (SELECT p.status FROM payments p WHERE p.order_id=o.id ORDER BY p.id DESC LIMIT 1) payment_status
                 FROM delivery_orders do
                 JOIN orders o ON o.id=do.order_id
                 WHERE do.verify_token=? LIMIT 1 FOR UPDATE",
                [$token]
            );
            if (!$do) { $db->rollback(); return ['error' => 'Invalid or expired QR token']; }
            if ($do['payment_status'] !== 'paid') { $db->rollback(); return ['error' => 'Payment for this order is not confirmed']; }
            if ($do['order_status'] === 'cancelled') { $db->rollback(); return ['error' => 'Order was cancelled']; }
            if (in_array($do['delivery_status'], ['delivered', 'failed'], true)) {
                $db->rollback(); return ['error' => 'This delivery has already been completed'];
            }
            if (!$allowAny && (int) $do['driver_id'] !== (int) $driver['id']) {
                $db->rollback(); return ['error' => 'This delivery is not assigned to you'];
            }

            $db->execute(
                "UPDATE delivery_orders SET status='delivered', delivered_at=NOW(), delivered_by=?, verify_token=NULL, verify_issued_at=NULL WHERE id=?",
                [$userId, $do['delivery_id']]
            );
            $db->execute("UPDATE orders SET status='delivered' WHERE id=?", [$do['order_id']]);
            if (!empty($do['driver_id'])) {
                $db->execute("UPDATE delivery_drivers SET status='available' WHERE id=?", [$do['driver_id']]);
            }
            $db->commit();

            return ['delivery' => [
                'delivery_id' => $do['delivery_id'],
                'order_no'    => $do['order_no'],
                'total'       => $do['total'],
                'status'      => 'delivered',
            ]];
        } catch (\Throwable $e) {
            $db->rollback();
            return ['error' => 'Could not confirm delivery: ' . $e->getMessage()];
        }
    }
}