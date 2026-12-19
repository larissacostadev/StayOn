-- Intermittent fasting: one row per fast. Times are UTC ISO strings ("2026-12-19T23:00:00.000Z").
CREATE TABLE fasts (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  hours       INT NOT NULL,
  started_at  VARCHAR(30) NOT NULL,
  planned_end VARCHAR(30) NOT NULL,
  ended_at    VARCHAR(30),
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX fasts_user (user_id, started_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

ALTER TABLE reminder_settings ADD COLUMN fasting TINYINT NOT NULL DEFAULT 1;
