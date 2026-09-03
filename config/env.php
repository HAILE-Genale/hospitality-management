<?php
/**
 * Lightweight .env loader.
 * Populates getenv()/$_ENV so config.php's getenv() calls pick up values
 * from the .env file without requiring any external dependency.
 */
function load_env(string $dir): void {
    $file = rtrim($dir, '/\\') . DIRECTORY_SEPARATOR . '.env';
    if (!is_file($file)) return;
    $lines = file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) return;
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) continue;
        if (str_starts_with($line, 'export ')) $line = trim(substr($line, 7));
        if (!str_contains($line, '=')) continue;
        [$key, $value] = explode('=', $line, 2);
        $key = trim($key);
        $value = trim($value);
        if ($key === '') continue;
        // Strip surrounding quotes.
        if (strlen($value) >= 2 && (($value[0] === '"' && substr($value, -1) === '"') || ($value[0] === "'" && substr($value, -1) === "'"))) {
            $value = substr($value, 1, -1);
        }
        if (getenv($key) !== false) {
            continue; // real environment wins
        }
        putenv("$key=$value");
        $_ENV[$key] = $value;
    }
}
