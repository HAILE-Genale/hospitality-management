<?php
require __DIR__ . '/../config/env.php';
load_env(__DIR__ . '/../');
$config = require __DIR__ . '/../config/config.php';
session_start();

spl_autoload_register(function ($class) {
    $prefix = 'App\\';
    if (str_starts_with($class, $prefix)) {
        $relative = substr($class, strlen($prefix));
        $file = __DIR__ . '/' . str_replace('\\', '/', $relative) . '.php';
        if (file_exists($file)) require $file;
    }
});

use App\Core\Database;
$db = new Database($config['db']);
