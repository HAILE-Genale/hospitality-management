<?php
namespace App\Core;

class Database {
    private \PDO $pdo;
    public function __construct(array $cfg) {
        $dsn = "mysql:host={$cfg['host']};port={$cfg['port']};dbname={$cfg['name']};charset={$cfg['charset']}";
        $this->pdo = new \PDO($dsn, $cfg['user'], $cfg['pass'], [
            \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
            \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
            \PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
    public function pdo(): \PDO { return $this->pdo; }
    public function all(string $sql, array $params=[]): array {
        $s=$this->pdo->prepare($sql); $s->execute($params); return $s->fetchAll();
    }
    public function one(string $sql, array $params=[]): ?array {
        $s=$this->pdo->prepare($sql); $s->execute($params); $r=$s->fetch(); return $r ?: null;
    }
    public function execute(string $sql, array $params=[]): int {
        $s=$this->pdo->prepare($sql); $s->execute($params); return $s->rowCount();
    }
    public function insert(string $sql, array $params=[]): int {
        $this->execute($sql,$params); return (int)$this->pdo->lastInsertId();
    }
    public function begin(): void { $this->pdo->beginTransaction(); }
    public function commit(): void { $this->pdo->commit(); }
    public function rollback(): void { if($this->pdo->inTransaction()) $this->pdo->rollBack(); }
}
