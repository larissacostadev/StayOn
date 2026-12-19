-- Diet templates a nutritionist reuses ("Dieta fixa 1.200 kcal"): targets and meals in the same shape as
-- PUT /pro/clients/:id/diet. pro_id NULL with a slug: the StayOn starting templates (db/diet-templates.ts).
CREATE TABLE diet_templates (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  pro_id      INT,
  slug        VARCHAR(40),
  name        VARCHAR(60) NOT NULL,
  description VARCHAR(300) NOT NULL DEFAULT '',
  targets     TEXT NOT NULL,
  meals       MEDIUMTEXT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY diet_templates_slug (slug),
  INDEX diet_templates_pro (pro_id),
  FOREIGN KEY (pro_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;
