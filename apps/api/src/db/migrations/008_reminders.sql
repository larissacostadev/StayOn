-- Reminders by Web Push (the PWA on the iPhone home screen, Android, desktop).
CREATE TABLE app_secrets (
  name  VARCHAR(60) PRIMARY KEY,
  value TEXT NOT NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

CREATE TABLE push_subscriptions (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  endpoint   VARCHAR(700) NOT NULL,
  p256dh     VARCHAR(200) NOT NULL,
  auth       VARCHAR(100) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY push_endpoint (endpoint(255)),
  INDEX push_user (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE reminder_settings (
  user_id       INT PRIMARY KEY,
  water         TINYINT NOT NULL DEFAULT 1,
  water_every   INT NOT NULL DEFAULT 120,      -- minutes
  water_from    VARCHAR(5) NOT NULL DEFAULT '08:00',
  water_to      VARCHAR(5) NOT NULL DEFAULT '21:00',
  meals         TINYINT NOT NULL DEFAULT 1,
  meal_lead     INT NOT NULL DEFAULT 0,        -- minutes before the meal time
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

-- One row per reminder sent, so a slot is never sent twice.
CREATE TABLE reminder_sent (
  user_id INT NOT NULL,
  kind    VARCHAR(12) NOT NULL,
  ref     VARCHAR(20) NOT NULL,
  date    VARCHAR(10) NOT NULL,
  PRIMARY KEY (user_id, kind, ref, date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;
