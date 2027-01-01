-- =========================================================
-- TOURNAMENT ARENA — Desain Basis Data MySQL (6 Tabel Utama)
-- Berdasarkan Rancangan Sistem & ERD Julkarnain_2400018080_B
-- =========================================================

CREATE DATABASE IF NOT EXISTS tournament_arena
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE tournament_arena;

-- 1. Tabel admin (berdiri sendiri untuk autentikasi JWT)
CREATE TABLE IF NOT EXISTS admin (
  id_admin INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  email VARCHAR(255) NULL,
  reset_token VARCHAR(64) NULL,
  reset_expires DATETIME NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  rate_key CHAR(64) PRIMARY KEY,
  attempts INT NOT NULL,
  window_started DATETIME NOT NULL,
  INDEX idx_auth_rate_window (window_started)
) ENGINE=InnoDB;

-- 2. Tabel klub
CREATE TABLE IF NOT EXISTS klub (
  id_klub INT AUTO_INCREMENT PRIMARY KEY,
  nama_klub VARCHAR(100) NOT NULL,
  negara VARCHAR(50) NOT NULL,
  logo VARCHAR(255) NOT NULL DEFAULT ''
) ENGINE=InnoDB;

-- 3. Tabel pemain (Relasi 1:N dari klub)
CREATE TABLE IF NOT EXISTS pemain (
  id_pemain INT AUTO_INCREMENT PRIMARY KEY,
  id_klub INT NOT NULL,
  nama_pemain VARCHAR(100) NOT NULL,
  posisi VARCHAR(30) NOT NULL,
  nomor_punggung INT NOT NULL,
  foto VARCHAR(255) NOT NULL DEFAULT '',
  CONSTRAINT fk_pemain_klub
    FOREIGN KEY (id_klub) REFERENCES klub(id_klub)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. Tabel pertandingan (Relasi 1:N dari klub home & away)
CREATE TABLE IF NOT EXISTS pertandingan (
  id_pertandingan INT AUTO_INCREMENT PRIMARY KEY,
  id_klub_home INT NOT NULL,
  id_klub_away INT NOT NULL,
  skor_home INT NULL DEFAULT NULL,
  skor_away INT NULL DEFAULT NULL,
  tanggal DATETIME NOT NULL,
  babak VARCHAR(50) NOT NULL,
  status_pertandingan VARCHAR(20) NOT NULL DEFAULT 'scheduled',
  kickoff_at DATETIME NULL,
  skor_penalti_home INT NULL DEFAULT NULL,
  skor_penalti_away INT NULL DEFAULT NULL,
  CONSTRAINT fk_pertandingan_home
    FOREIGN KEY (id_klub_home) REFERENCES klub(id_klub)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_pertandingan_away
    FOREIGN KEY (id_klub_away) REFERENCES klub(id_klub)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 5. Tabel klasemen (Relasi 1:1 dengan klub)
CREATE TABLE IF NOT EXISTS klasemen (
  id_klasemen INT AUTO_INCREMENT PRIMARY KEY,
  id_klub INT NOT NULL UNIQUE,
  main INT NOT NULL DEFAULT 0,
  menang INT NOT NULL DEFAULT 0,
  seri INT NOT NULL DEFAULT 0,
  kalah INT NOT NULL DEFAULT 0,
  poin INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_klasemen_klub
    FOREIGN KEY (id_klub) REFERENCES klub(id_klub)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 6. Tabel statistik_pemain (Relasi 1:1 dengan pemain)
CREATE TABLE IF NOT EXISTS statistik_pemain (
  id_statistik INT AUTO_INCREMENT PRIMARY KEY,
  id_pemain INT NOT NULL UNIQUE,
  jumlah_gol INT NOT NULL DEFAULT 0,
  jumlah_assist INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_statistik_pemain
    FOREIGN KEY (id_pemain) REFERENCES pemain(id_pemain)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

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
