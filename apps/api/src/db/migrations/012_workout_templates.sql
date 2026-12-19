-- Training programs a personal trainer reuses ("Iniciante ABC 3x/semana"). The workouts of a template are
-- ordinary workouts owned by the trainer with template_id set, so the workout editor edits them; they never
-- show in anyone's plan. Applying a template copies its workouts to the client.
CREATE TABLE workout_templates (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  pro_id      INT NOT NULL,
  name        VARCHAR(60) NOT NULL,
  description VARCHAR(300) NOT NULL DEFAULT '',
  level       VARCHAR(20) NOT NULL DEFAULT '',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX workout_templates_pro (pro_id),
  FOREIGN KEY (pro_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

ALTER TABLE workouts ADD COLUMN template_id INT NULL;
ALTER TABLE workouts ADD INDEX workouts_template (template_id);
ALTER TABLE workouts ADD CONSTRAINT workouts_template_fk FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE CASCADE;
