<?php
/**
 * Application bootstrap — wires config, autoloading, session and database.
 * Every entry point (API, CLI scripts, tests) starts here.
 */
define('APP_ROOT', realpath(__DIR__ . '/..') ?: __DIR__ . '/..');

require APP_ROOT . '/config/env.php';

spl_autoload_register(function ($class) {
    $prefix = 'App\\';
    if (str_starts_with($class, $prefix)) {
        $relative = substr($class, strlen($prefix));
        $file = __DIR__ . '/' . str_replace('\\', '/', $relative) . '.php';
        if (file_exists($file)) require $file;
    }
});

// Single source of truth for every environment-driven value.
// From here on, read configuration with App\Core\Config::get('…'), never getenv().
$config = \App\Core\Config::load(APP_ROOT);

session_start();

use App\Core\Database;
$db = null;
try {
    $db = new Database($config['db']);
} catch (\Throwable $e) {
    // Log the error and return a JSON response
    if (class_exists('App\\Core\\Logger')) {
        \App\Core\Logger::error('Database connection failed', ['error' => $e->getMessage()]);
    }
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Database connection failed']);
    exit;
}
