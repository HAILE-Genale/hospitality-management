<?php
namespace App\Core;

class Auth {
    public static function attempt(Database $db, string $email, string $password): bool {
        $u=$db->one("SELECT * FROM users WHERE email=? AND is_active=1 LIMIT 1",[$email]);
        if($u && password_verify($password,$u['password_hash'])){
            $_SESSION['user']=$u; return true;
        }
        return false;
    }
    public static function user(): ?array { return $_SESSION['user'] ?? null; }
    public static function check(): bool { return isset($_SESSION['user']); }
    public static function logout(): void { unset($_SESSION['user']); session_regenerate_id(true); }
    public static function requireLogin(): void { if(!self::check()){ header('Location: index.php'); exit; } }
}
