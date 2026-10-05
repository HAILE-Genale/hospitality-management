<?php
namespace App\Core;

/**
 * Simple JSON logger for internal use.
 * Writes one JSON line per log entry to a file in the project logs directory.
 */
class Logger
{
    private static string $logFile = __DIR__.'/../../../logs/app.log';


    private static function write(string $level, string $message = '', array $context = []): void
    {
        // Ensure log directory exists
        $dir = dirname(self::$logFile);
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        $entry = array_merge([
            'timestamp' => (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))->format('c'),
            'level' => $level,
            'request_id' => $_SERVER['REQUEST_ID'] ?? null,
            'message' => $message,
        ], $context);
        file_put_contents(self::$logFile, json_encode($entry, JSON_UNESCAPED_SLASHES)."\n", FILE_APPEND | LOCK_EX);
    }

    public static function debug(string $message = '', array $context = []): void { self::write('debug', $message, $context); }
    public static function info(string $message = '', array $context = []): void { self::write('info', $message, $context); }
    public static function warning(string $message = '', array $context = []): void { self::write('warning', $message, $context); }
    public static function error(string $message = '', array $context = []): void { self::write('error', $message, $context); }
}
?>
