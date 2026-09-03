<?php
return [
    'app_name' => getenv('APP_NAME') ?: 'Hospitality Management',
    'base_url' => getenv('APP_URL') ?: '',
    'db' => [
        'host' => getenv('DB_HOST') ?: '127.0.0.1',
        'port' => getenv('DB_PORT') ?: '3306',
        'name' => getenv('DB_NAME') ?: 'hospitality',
        'user' => getenv('DB_USER') ?: 'root',
        'pass' => getenv('DB_PASS') ?: '',
        'charset' => 'utf8mb4',
    ],
    'currency' => getenv('APP_CURRENCY') ?: 'ETB',
];
