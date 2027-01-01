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
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pertandingan' AND COLUMN_NAME = 'kickoff_at') = 0,
  'ALTER TABLE pertandingan ADD COLUMN kickoff_at DATETIME NULL',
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

SET @migration_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'statistik_pemain' AND COLUMN_NAME = 'jumlah_assist') = 0,
  'ALTER TABLE statistik_pemain ADD COLUMN jumlah_assist INT NOT NULL DEFAULT 0',
  'SELECT 1'
);
PREPARE migration_stmt FROM @migration_sql;
EXECUTE migration_stmt;
DEALLOCATE PREPARE migration_stmt;

CREATE TABLE IF NOT EXISTS pertandingan_tim (
  id_pertandingan INT NOT NULL,
  id_klub INT NOT NULL,
  formasi VARCHAR(20) NOT NULL DEFAULT '4-4-2',
  PRIMARY KEY (id_pertandingan, id_klub),
  CONSTRAINT fk_pertandingan_tim_match
    FOREIGN KEY (id_pertandingan) REFERENCES pertandingan(id_pertandingan)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_pertandingan_tim_club
    FOREIGN KEY (id_klub) REFERENCES klub(id_klub)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pertandingan_susunan (
  id_susunan INT AUTO_INCREMENT PRIMARY KEY,
  id_pertandingan INT NOT NULL,
  id_klub INT NOT NULL,
  id_pemain INT NOT NULL,
  posisi_lapangan VARCHAR(30) NOT NULL,
  peran VARCHAR(20) NOT NULL,
  urutan SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uq_pertandingan_susunan_player (id_pertandingan, id_klub, id_pemain),
  CONSTRAINT fk_pertandingan_susunan_team
    FOREIGN KEY (id_pertandingan, id_klub) REFERENCES pertandingan_tim(id_pertandingan, id_klub)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_pertandingan_susunan_player
    FOREIGN KEY (id_pemain) REFERENCES pemain(id_pemain)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pertandingan_event (
  id_event INT AUTO_INCREMENT PRIMARY KEY,
  id_pertandingan INT NOT NULL,
  id_klub INT NOT NULL,
  jenis_event VARCHAR(24) NOT NULL,
  menit SMALLINT UNSIGNED NOT NULL,
  id_pemain INT NOT NULL,
  id_pemain_kedua INT NULL,
  catatan VARCHAR(255) NOT NULL DEFAULT '',
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pertandingan_event_order (id_pertandingan, menit, id_event),
  CONSTRAINT fk_pertandingan_event_match
    FOREIGN KEY (id_pertandingan) REFERENCES pertandingan(id_pertandingan)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_pertandingan_event_club
    FOREIGN KEY (id_klub) REFERENCES klub(id_klub)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_pertandingan_event_player
    FOREIGN KEY (id_pemain) REFERENCES pemain(id_pemain)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_pertandingan_event_second_player
    FOREIGN KEY (id_pemain_kedua) REFERENCES pemain(id_pemain)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;
