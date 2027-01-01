SET @migration_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admin' AND COLUMN_NAME = 'email') = 0,
  'ALTER TABLE admin ADD COLUMN email VARCHAR(255) NULL',
  'SELECT 1'
);
PREPARE migration_stmt FROM @migration_sql;
EXECUTE migration_stmt;
DEALLOCATE PREPARE migration_stmt;

SET @migration_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admin' AND COLUMN_NAME = 'reset_token') = 0,
  'ALTER TABLE admin ADD COLUMN reset_token VARCHAR(64) NULL',
  'SELECT 1'
);
PREPARE migration_stmt FROM @migration_sql;
EXECUTE migration_stmt;
DEALLOCATE PREPARE migration_stmt;

SET @migration_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admin' AND COLUMN_NAME = 'reset_expires') = 0,
  'ALTER TABLE admin ADD COLUMN reset_expires DATETIME NULL',
  'SELECT 1'
);
PREPARE migration_stmt FROM @migration_sql;
EXECUTE migration_stmt;
DEALLOCATE PREPARE migration_stmt;

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  rate_key CHAR(64) PRIMARY KEY,
  attempts INT NOT NULL,
  window_started DATETIME NOT NULL,
  INDEX idx_auth_rate_window (window_started)
) ENGINE=InnoDB;

SET @migration_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pertandingan' AND COLUMN_NAME = 'status_pertandingan') = 0,
  'ALTER TABLE pertandingan ADD COLUMN status_pertandingan VARCHAR(20) NOT NULL DEFAULT ''scheduled''',
  'SELECT 1'
);
PREPARE migration_stmt FROM @migration_sql;
EXECUTE migration_stmt;
DEALLOCATE PREPARE migration_stmt;

SET @migration_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pertandingan' AND COLUMN_NAME = 'skor_penalti_home') = 0,
  'ALTER TABLE pertandingan ADD COLUMN skor_penalti_home INT NULL DEFAULT NULL',
  'SELECT 1'
);
PREPARE migration_stmt FROM @migration_sql;
EXECUTE migration_stmt;
DEALLOCATE PREPARE migration_stmt;

SET @migration_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pertandingan' AND COLUMN_NAME = 'skor_penalti_away') = 0,
  'ALTER TABLE pertandingan ADD COLUMN skor_penalti_away INT NULL DEFAULT NULL',
  'SELECT 1'
);
PREPARE migration_stmt FROM @migration_sql;
EXECUTE migration_stmt;
DEALLOCATE PREPARE migration_stmt;

UPDATE pertandingan
SET status_pertandingan = 'finished'
WHERE status_pertandingan = 'scheduled'
  AND skor_home IS NOT NULL
  AND skor_away IS NOT NULL;
