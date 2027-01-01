-- Tables of the till. Everything starts with pos_, so it can share a database with other software (the back office uses bo_).
-- Money is whole cents and whole riel. Numbers made by a device (orders, lines, tickets) are 53 bit, so they are BIGINT.
CREATE TABLE IF NOT EXISTS pos_state (            -- one line. It is locked for every change, so two devices never do two things at once.
  id TINYINT PRIMARY KEY, rev BIGINT NOT NULL DEFAULT 1, order_no INT NOT NULL DEFAULT 0, bill_no INT NOT NULL DEFAULT 1000
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_staff (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL, name_km VARCHAR(80) NOT NULL, role ENUM('cashier','waiter','kitchen','manager') NOT NULL,
  pin_hash VARCHAR(255) NOT NULL, active TINYINT NOT NULL DEFAULT 1, seen_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_devices (          -- a tablet or computer that was let in once with a code. Four digits alone are too little on the internet.
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL, code_hash CHAR(64) NULL, code_until DATETIME NULL, token_hash CHAR(64) NULL, seen_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_tries (id VARCHAR(80) PRIMARY KEY, fails INT NOT NULL DEFAULT 0, last_at DATETIME NOT NULL, locked_until DATETIME NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_items (            -- what changed since pos.json was written: price, stock, sold out; and products first met at the till (own = 1)
  id BIGINT PRIMARY KEY, price_cents INT NULL, stock INT NULL, counted TINYINT NOT NULL DEFAULT 0, sold_out TINYINT NULL,
  own TINYINT NOT NULL DEFAULT 0, name VARCHAR(80) NULL, code VARCHAR(20) NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_shifts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, opened_by INT UNSIGNED NOT NULL, opened_at DATETIME NOT NULL, open_usd INT NOT NULL, open_khr INT NOT NULL,
  closed_by INT UNSIGNED NULL, closed_at DATETIME NULL, want_usd INT NULL, want_khr INT NULL, close_usd INT NULL, close_khr INT NULL, close_count VARCHAR(500) NULL, why VARCHAR(200) NOT NULL DEFAULT '',
  KEY (closed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_orders (           -- status 0 open, 1 paid, 2 dropped
  id BIGINT PRIMARY KEY, no INT NOT NULL, table_code VARCHAR(6) NULL, away TINYINT NOT NULL DEFAULT 0, guests SMALLINT NOT NULL DEFAULT 0, held TINYINT NOT NULL DEFAULT 0, asked TINYINT NOT NULL DEFAULT 0,
  off_pct TINYINT UNSIGNED NULL, off_cents INT NULL, off_by INT UNSIGNED NULL, staff_id INT UNSIGNED NOT NULL, opened_at DATETIME NOT NULL, touched_at DATETIME NOT NULL, status TINYINT NOT NULL DEFAULT 0,
  KEY (status, table_code), KEY (status, touched_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_lines (
  k BIGINT PRIMARY KEY, order_id BIGINT NOT NULL, pos INT UNSIGNED NOT NULL AUTO_INCREMENT, item_id BIGINT NOT NULL, qty SMALLINT NOT NULL, grams INT NOT NULL DEFAULT 0, pick VARCHAR(500) NOT NULL, note VARCHAR(120) NOT NULL DEFAULT '',
  price_cents INT NOT NULL, sent TINYINT NOT NULL DEFAULT 0, paid TINYINT NOT NULL DEFAULT 0, KEY (order_id, pos), KEY (pos)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_tickets (
  id BIGINT PRIMARY KEY, order_id BIGINT NOT NULL, state ENUM('new','cook','ready','gone') NOT NULL DEFAULT 'new', at DATETIME NOT NULL, body TEXT NOT NULL, done VARCHAR(2000) NOT NULL DEFAULT '[]', KEY (state, at), KEY (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_bills (            -- written once, never changed, except for the refund
  no INT PRIMARY KEY, order_id BIGINT NOT NULL UNIQUE, order_no INT NOT NULL, table_code VARCHAR(6) NULL, away TINYINT NOT NULL, staff_id INT UNSIGNED NOT NULL, staff_name VARCHAR(80) NOT NULL, staff_name_km VARCHAR(80) NOT NULL,
  shift_id INT UNSIGNED NOT NULL, at DATETIME NOT NULL, body MEDIUMTEXT NOT NULL, sub_cents INT NOT NULL, off_cents INT NOT NULL, off_pct TINYINT UNSIGNED NULL, off_by INT UNSIGNED NULL, total_cents INT NOT NULL, tax DECIMAL(5,2) NOT NULL, rate INT NOT NULL,
  refunded_at DATETIME NULL, refund_by INT UNSIGNED NULL, refund_ok INT UNSIGNED NULL, refund_shift INT UNSIGNED NULL, refund_usd INT NULL, refund_khr INT NULL, KEY (shift_id), KEY (refund_shift), KEY (at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, order_id BIGINT NOT NULL, bill_no INT NULL, shift_id INT UNSIGNED NOT NULL, how ENUM('cash','qr','card') NOT NULL, cents INT NOT NULL,
  usd INT NOT NULL DEFAULT 0, khr INT NOT NULL DEFAULT 0, back_usd INT NOT NULL DEFAULT 0, back_khr INT NOT NULL DEFAULT 0, staff_id INT UNSIGNED NOT NULL, at DATETIME NOT NULL, KEY (order_id), KEY (bill_no), KEY (shift_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_voids (            -- dishes cancelled after the kitchen had them
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, order_id BIGINT NOT NULL, name VARCHAR(80) NOT NULL, qty SMALLINT NOT NULL, cents INT NOT NULL, why VARCHAR(80) NOT NULL, staff_id INT UNSIGNED NOT NULL, ok_by INT UNSIGNED NOT NULL, at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_booked (table_code VARCHAR(6) PRIMARY KEY, name VARCHAR(60) NOT NULL, name_km VARCHAR(60) NOT NULL, at CHAR(5) NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_keys (id VARCHAR(60) PRIMARY KEY, answer VARCHAR(500) NOT NULL, at DATETIME NOT NULL, KEY (at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pos_log (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, at DATETIME NOT NULL, staff_id INT UNSIGNED NOT NULL, kind VARCHAR(20) NOT NULL, what VARCHAR(200) NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
