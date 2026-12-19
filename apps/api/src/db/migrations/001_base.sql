-- StayOn — MySQL / TiDB schema (baseline).
-- Every record that belongs to a person points to users(id) ON DELETE CASCADE, so deleting an account
-- removes its data. Times stored by the database are UTC ('YYYY-MM-DD HH:MM:SS'); the connection runs in
-- time_zone '+00:00'. Dates that the app computes in local time ("YYYY-MM-DD", "YYYY-MM-DDTHH:MM") are text.
-- Columns with a default are VARCHAR: TiDB only accepts expression defaults on TEXT columns.

CREATE TABLE users (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  email             VARCHAR(191) NOT NULL UNIQUE,
  password_hash     VARCHAR(255),
  role              VARCHAR(8) NOT NULL DEFAULT 'user',
  email_verified_at DATETIME NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE profiles (
  user_id          INT PRIMARY KEY,
  display_name     VARCHAR(120) NOT NULL,
  full_name        VARCHAR(160),
  username         VARCHAR(64) NOT NULL UNIQUE,
  initials         VARCHAR(8) NOT NULL,
  bio              VARCHAR(1000) NOT NULL DEFAULT '',
  city             VARCHAR(120) NOT NULL DEFAULT '',
  avatar_url       VARCHAR(500),
  avatar_tone      VARCHAR(32) NOT NULL DEFAULT 'damasco',
  level            VARCHAR(32) NOT NULL DEFAULT 'Iniciante',
  focus_modality   VARCHAR(40),
  modalities       VARCHAR(1000) NOT NULL DEFAULT '[]',   -- JSON array
  goals            VARCHAR(1000) NOT NULL DEFAULT '[]',   -- JSON array
  training_days    VARCHAR(100) NOT NULL DEFAULT '[]',    -- JSON array of weekday indexes 0..6 (0 = segunda)
  reminder_slot    VARCHAR(32),
  phone            VARCHAR(32),
  birth_date       VARCHAR(10),
  sex              VARCHAR(16),
  height_cm        DOUBLE,
  address          VARCHAR(2000) NOT NULL DEFAULT '{}',   -- JSON
  show_level       TINYINT NOT NULL DEFAULT 1,
  show_streak      TINYINT NOT NULL DEFAULT 1,
  theme            VARCHAR(8) NOT NULL DEFAULT 'auto',
  color_theme      VARCHAR(16) NOT NULL DEFAULT 'aurora',
  units_distance   VARCHAR(8) NOT NULL DEFAULT 'km',
  units_weight     VARCHAR(8) NOT NULL DEFAULT 'kg',
  notifications    VARCHAR(500) NOT NULL DEFAULT '{"reminders":true,"messages":true,"reactions":true,"news":false}',
  privacy          VARCHAR(16) NOT NULL DEFAULT 'public',
  hide_route_ends  TINYINT NOT NULL DEFAULT 1,
  weekly_goal      INT NOT NULL DEFAULT 5,
  pro_title        VARCHAR(120),
  onboarding_done  TINYINT NOT NULL DEFAULT 0,
  password_changed_at VARCHAR(10),
  pro_profile      VARCHAR(8000) NOT NULL DEFAULT '{}',    -- JSON
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE follows (
  follower_id  INT NOT NULL,
  following_id INT NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (follower_id, following_id),
  FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Professional ↔ client link (personal trainer or nutritionist)
CREATE TABLE coaching (
  pro_id      INT NOT NULL,
  client_id   INT NOT NULL,
  kind        VARCHAR(16) NOT NULL,                 -- training | nutrition
  invite_code VARCHAR(32) COLLATE utf8mb4_bin,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pro_id, client_id, kind),
  FOREIGN KEY (pro_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Exercise library. owner_id NULL = StayOn library; otherwise created by a user or pro.
CREATE TABLE exercises (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  owner_id      INT,
  name          VARCHAR(160) NOT NULL,
  muscle_group  VARCHAR(60) NOT NULL,
  category      VARCHAR(60) NOT NULL,
  equipment     VARCHAR(80) NOT NULL,
  description   VARCHAR(2000) NOT NULL DEFAULT '',
  instructions  VARCHAR(4000) NOT NULL DEFAULT '',
  media_url     VARCHAR(500),
  media_url_2   VARCHAR(500),
  difficulty    VARCHAR(32) NOT NULL DEFAULT 'Iniciante',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX exercises_name (name),
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE workouts (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  author_id   INT,                                  -- the pro who wrote it, or the user
  letter      VARCHAR(4),
  name        VARCHAR(160) NOT NULL,
  modality    VARCHAR(40) NOT NULL DEFAULT 'Musculação',
  weekday     INT,                                  -- 0 = segunda … 6 = domingo
  est_minutes INT,
  notes       VARCHAR(2000) NOT NULL DEFAULT '',
  position    INT NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE workout_exercises (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  workout_id     INT NOT NULL,
  exercise_id    INT NOT NULL,
  position       INT NOT NULL DEFAULT 0,
  sets           INT NOT NULL DEFAULT 3,
  reps           VARCHAR(32) NOT NULL DEFAULT '10',
  rest_seconds   INT NOT NULL DEFAULT 60,
  target_load_kg DOUBLE,
  notes          VARCHAR(1000) NOT NULL DEFAULT '',
  FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Structured sessions for endurance plans (run/swim/bike/Hyrox) in the hybrid week
CREATE TABLE plan_sessions (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  author_id   INT,
  date        VARCHAR(10) NOT NULL,
  modality    VARCHAR(40) NOT NULL,
  title       VARCHAR(160) NOT NULL,
  workout_id  INT,
  blocks      VARCHAR(8000) NOT NULL DEFAULT '[]',  -- JSON [{tag,title,detail,tone}]
  notes       VARCHAR(2000) NOT NULL DEFAULT '',
  est_minutes INT,
  INDEX plan_sessions_user (user_id, date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE activities (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  user_id            INT NOT NULL,
  type               VARCHAR(20) NOT NULL,          -- run, walk, bike, gym, functional, hyrox, swim, yoga, other
  title              VARCHAR(160) NOT NULL,
  description        VARCHAR(2000) NOT NULL DEFAULT '',
  place              VARCHAR(200) NOT NULL DEFAULT '',
  started_at         VARCHAR(32) NOT NULL,          -- app local time
  duration_s         INT NOT NULL DEFAULT 0,
  distance_m         DOUBLE,
  calories           INT,
  elevation_gain_m   DOUBLE,
  elevation_max_m    DOUBLE,
  avg_hr             INT,
  sets_count         INT,
  volume_kg          DOUBLE,
  workout_id         INT,
  visibility         VARCHAR(16) NOT NULL DEFAULT 'followers',
  is_pr              TINYINT NOT NULL DEFAULT 0,
  pr_label           VARCHAR(160),
  route              MEDIUMTEXT,                    -- JSON [[lat, lng], …] recorded by the phone GPS
  completion         TEXT,                          -- JSON {done, total, missing:[…]} for plan workouts
  external_id        VARCHAR(191) COLLATE utf8mb4_bin,                  -- from Apple Saúde / Health Connect, so a resend never duplicates
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_activities_user (user_id, started_at),
  UNIQUE KEY activities_external (user_id, external_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE set_logs (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  user_id             INT NOT NULL,
  workout_exercise_id INT,
  exercise_id         INT NOT NULL,
  activity_id         INT,
  session_date        VARCHAR(10) NOT NULL,
  set_number          INT NOT NULL,
  reps                INT,
  load_kg             DOUBLE,
  done                TINYINT NOT NULL DEFAULT 1,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_setlogs_ex (user_id, exercise_id, session_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (workout_exercise_id) REFERENCES workout_exercises(id) ON DELETE SET NULL,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE,
  FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE posts (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT NOT NULL,
  activity_id      INT,
  kind             VARCHAR(16) NOT NULL DEFAULT 'activity',   -- activity | text | achievement
  title            VARCHAR(200) NOT NULL DEFAULT '',
  body             VARCHAR(4000) NOT NULL DEFAULT '',
  achievement_code VARCHAR(64),
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NULL,
  INDEX idx_posts_created (created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE post_media (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  post_id  INT NOT NULL,
  url      VARCHAR(500) NOT NULL,
  type     VARCHAR(16) NOT NULL DEFAULT 'image',
  position INT NOT NULL DEFAULT 0,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE comments (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  post_id    INT NOT NULL,
  user_id    INT NOT NULL,
  body       TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL,
  INDEX idx_comments_post (post_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE likes (       -- "Tá on"
  post_id    INT NOT NULL,
  user_id    INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE nutrition_targets (
  user_id    INT PRIMARY KEY,
  author_id  INT,
  kcal       INT NOT NULL,
  protein_g  INT NOT NULL,
  carbs_g    INT NOT NULL,
  fat_g      INT NOT NULL,
  water_ml   INT NOT NULL DEFAULT 2500,
  free_meals INT NOT NULL DEFAULT 1,               -- free meals allowed per week
  note       VARCHAR(2000) NOT NULL DEFAULT '',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE meals (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  user_id   INT NOT NULL,
  author_id INT,
  time      VARCHAR(5) NOT NULL,                    -- HH:MM
  name      VARCHAR(120) NOT NULL,
  items     TEXT NOT NULL,
  kcal      INT NOT NULL DEFAULT 0,
  protein_g INT NOT NULL DEFAULT 0,
  carbs_g   INT NOT NULL DEFAULT 0,
  fat_g     INT NOT NULL DEFAULT 0,
  foods     MEDIUMTEXT,                             -- JSON [{foodId, name, measure, grams, qty, kcal, …}] set by the nutritionist
  position  INT NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Food list for diets. owner_id NULL = StayOn list; otherwise registered by a professional. Values are per portion.
CREATE TABLE foods (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  owner_id   INT,
  name       VARCHAR(160) NOT NULL,
  measure    VARCHAR(80) NOT NULL,
  grams      VARCHAR(40) NOT NULL DEFAULT '',
  kcal       DOUBLE NOT NULL,
  protein_g  DOUBLE NOT NULL DEFAULT 0,
  carbs_g    DOUBLE NOT NULL DEFAULT 0,
  fat_g      DOUBLE NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX foods_name (name),
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Recipes (library when author_id is NULL). ingredients/steps are JSON arrays.
CREATE TABLE recipes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  author_id   INT,
  slug        VARCHAR(120) UNIQUE,
  name        VARCHAR(160) NOT NULL,
  category    VARCHAR(60) NOT NULL,
  minutes     INT NOT NULL DEFAULT 10,
  difficulty  VARCHAR(32) NOT NULL DEFAULT 'Fácil',
  portion     VARCHAR(200) NOT NULL DEFAULT '',
  ingredients VARCHAR(4000) NOT NULL DEFAULT '[]',
  steps       VARCHAR(6000) NOT NULL DEFAULT '[]',
  tip         VARCHAR(1000) NOT NULL DEFAULT '',
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Equivalent options the nutritionist allows for a meal. extras is a JSON array of ingredients outside the recipe.
CREATE TABLE meal_options (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  meal_id    INT NOT NULL,
  position   INT NOT NULL DEFAULT 0,
  title      VARCHAR(160) NOT NULL,
  recipe_id  INT,
  extras     VARCHAR(4000) NOT NULL DEFAULT '[]',
  is_default TINYINT NOT NULL DEFAULT 0,
  FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE CASCADE,
  FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE meal_logs (
  meal_id   INT NOT NULL,
  user_id   INT NOT NULL,
  date      VARCHAR(10) NOT NULL,
  option_id INT,
  photo_url VARCHAR(500),
  free      TINYINT NOT NULL DEFAULT 0,             -- "refeição livre": ate something outside the plan
  free_note VARCHAR(1000),
  PRIMARY KEY (meal_id, date),
  INDEX meal_logs_user (user_id, date),
  FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (option_id) REFERENCES meal_options(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Recipes a person marked with the heart.
CREATE TABLE recipe_favorites (
  user_id   INT NOT NULL,
  recipe_id INT NOT NULL,
  PRIMARY KEY (user_id, recipe_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE water_logs (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  date       VARCHAR(10) NOT NULL,
  ml         INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX water_logs_user (user_id, date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE measurements (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL,
  date          VARCHAR(10) NOT NULL,
  source        VARCHAR(16) NOT NULL DEFAULT 'manual',   -- manual | scale | device
  weight_kg     DOUBLE,
  body_fat_pct  DOUBLE,
  muscle_kg     DOUBLE,
  fat_kg        DOUBLE,
  water_pct     DOUBLE,
  waist_cm      DOUBLE,
  hip_cm        DOUBLE,
  arm_cm        DOUBLE,
  thigh_cm      DOUBLE,
  chest_cm      DOUBLE,
  calf_cm       DOUBLE,
  visceral_fat  DOUBLE,                                  -- bioimpedance visceral fat level
  bmr_kcal      DOUBLE,                                  -- basal metabolic rate from the scale
  author_id     INT,                                     -- professional who recorded it (NULL = the person)
  external_id   VARCHAR(191) COLLATE utf8mb4_bin,
  INDEX measurements_user (user_id, date),
  UNIQUE KEY measurements_external (user_id, external_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE challenges (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  title          VARCHAR(160) NOT NULL,
  description    VARCHAR(2000) NOT NULL,
  modality       VARCHAR(40) NOT NULL,
  goal_km        DOUBLE NOT NULL,
  max_sessions   INT,
  ends_at        VARCHAR(32) NOT NULL,
  physical_medal TINYINT NOT NULL DEFAULT 0
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE challenge_participants (
  challenge_id INT NOT NULL,
  user_id      INT NOT NULL,
  progress_km  DOUBLE NOT NULL DEFAULT 0,
  joined_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (challenge_id, user_id),
  FOREIGN KEY (challenge_id) REFERENCES challenges(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE achievements (
  id     INT AUTO_INCREMENT PRIMARY KEY,
  code   VARCHAR(64) NOT NULL UNIQUE,
  title  VARCHAR(160) NOT NULL,
  icon   VARCHAR(40) NOT NULL,
  kind   VARCHAR(16) NOT NULL DEFAULT 'medal'        -- medal | badge
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE user_achievements (
  user_id        INT NOT NULL,
  achievement_id INT NOT NULL,
  earned_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, achievement_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Direct messages (user ↔ professional, groups)
CREATE TABLE conversations (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  title      VARCHAR(160),
  is_group   TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;
CREATE TABLE conversation_members (
  conversation_id INT NOT NULL,
  user_id         INT NOT NULL,
  last_read_at    DATETIME NULL,
  PRIMARY KEY (conversation_id, user_id),
  INDEX conversation_members_user (user_id),
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;
CREATE TABLE messages (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  sender_id       INT NOT NULL,
  body            TEXT NOT NULL,
  attachment      TEXT,                              -- JSON (e.g. shared workout)
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_messages_conv (conversation_id, created_at),
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- AI assistant ("On")
CREATE TABLE ai_conversations (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;
CREATE TABLE ai_messages (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  role            VARCHAR(16) NOT NULL,              -- user | assistant
  content         TEXT NOT NULL,
  cards           VARCHAR(8000) NOT NULL DEFAULT '[]', -- JSON rich cards for the UI
  provider        VARCHAR(40) NOT NULL DEFAULT 'demo',
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES ai_conversations(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Consultations between a client and their professional (video, voice call or in person).
CREATE TABLE consultations (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  client_id  INT NOT NULL,
  pro_id     INT NOT NULL,
  starts_at  VARCHAR(32) NOT NULL,                   -- YYYY-MM-DDTHH:MM (local time)
  minutes    INT NOT NULL DEFAULT 30,
  mode       VARCHAR(16) NOT NULL,                   -- video | call | presencial
  reason     VARCHAR(1000) NOT NULL DEFAULT '',
  status     VARCHAR(16) NOT NULL DEFAULT 'scheduled',
  room       VARCHAR(120) NOT NULL,                  -- video room name
  created_by INT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (pro_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Files a professional keeps about a client (exams, bioimpedance reports), with an AI summary.
CREATE TABLE client_files (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  client_id  INT NOT NULL,
  pro_id     INT NOT NULL,
  name       VARCHAR(200) NOT NULL,
  kind       VARCHAR(16) NOT NULL DEFAULT 'outro',   -- exame | bioimpedancia | avaliacao | outro
  note       VARCHAR(1000) NOT NULL DEFAULT '',
  url        VARCHAR(500) NOT NULL,
  mime       VARCHAR(80) NOT NULL,
  size       INT NOT NULL DEFAULT 0,
  summary    VARCHAR(8000) NOT NULL DEFAULT '',
  provider   VARCHAR(40) NOT NULL DEFAULT 'demo',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (pro_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Questions a professional asks the AI about one client.
CREATE TABLE client_ai_messages (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  pro_id     INT NOT NULL,
  client_id  INT NOT NULL,
  role       VARCHAR(16) NOT NULL,                   -- user | assistant
  content    TEXT NOT NULL,
  provider   VARCHAR(40) NOT NULL DEFAULT 'demo',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (pro_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- ------------------------------------------------------------------ authentication

-- One row per signed-in device. Only SHA-256 hashes of the tokens are stored.
CREATE TABLE sessions (
  id                 VARCHAR(64) COLLATE utf8mb4_bin PRIMARY KEY,        -- random public id (to list and revoke)
  user_id            INT NOT NULL,
  access_hash        VARCHAR(64) COLLATE utf8mb4_bin NOT NULL UNIQUE,
  access_expires_at  BIGINT NOT NULL,                -- epoch ms
  refresh_hash       VARCHAR(64) COLLATE utf8mb4_bin NOT NULL UNIQUE,
  prev_refresh_hash  VARCHAR(64) COLLATE utf8mb4_bin,                    -- last rotated refresh token: reuse = theft, revoke
  refresh_expires_at BIGINT NOT NULL,
  device             VARCHAR(120) NOT NULL DEFAULT '',
  ip                 VARCHAR(64) NOT NULL DEFAULT '',
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at         DATETIME NULL,
  INDEX sessions_user (user_id),
  INDEX sessions_prev (prev_refresh_hash),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Password reset and e-mail verification codes: hashed (HMAC), short-lived, single use.
CREATE TABLE auth_codes (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  purpose    VARCHAR(16) NOT NULL,                   -- reset | verify
  code_hash  VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
  expires_at BIGINT NOT NULL,                        -- epoch ms
  attempts   INT NOT NULL DEFAULT 0,
  used_at    DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX auth_codes_user (user_id, purpose),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Failed sign-ins and code requests, by hashed e-mail or IP, for throttling.
CREATE TABLE auth_events (
  id   BIGINT AUTO_INCREMENT PRIMARY KEY,
  `key` VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,                       -- e.g. login:<sha256(email)>, forgot:<sha256(email)>
  at   BIGINT NOT NULL,                              -- epoch ms
  INDEX auth_events_key (`key`, at)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Security-relevant events. Never stores passwords, tokens or codes.
CREATE TABLE audit_log (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT,
  event      VARCHAR(64) NOT NULL,
  ip         VARCHAR(64) NOT NULL DEFAULT '',
  meta       VARCHAR(2000) NOT NULL DEFAULT '{}',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX audit_log_user (user_id, created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- ------------------------------------------------------------------ LGPD
-- Consent history. Append-only: the current state of a purpose is its latest row.
-- terms = Termos de Uso + Política de Privacidade; health = dados de saúde (art. 11); ai = assistente de IA
CREATE TABLE consents (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  purpose    VARCHAR(16) NOT NULL,                   -- terms | health | ai
  version    VARCHAR(32) NOT NULL,
  granted    TINYINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX consents_user (user_id, purpose, id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- Assistant usage per person per day: enforces the daily limits.
CREATE TABLE ai_usage (
  day           VARCHAR(10) NOT NULL,                -- YYYY-MM-DD
  user_id       INT NOT NULL,
  requests      INT NOT NULL DEFAULT 0,
  input_tokens  INT NOT NULL DEFAULT 0,
  output_tokens INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, user_id),
  INDEX ai_usage_day (day),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- ------------------------------------------------------------------ health integrations
-- Data read on the phone (Apple Saúde / Health Connect) and sent to the API in batches.

CREATE TABLE devices (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL,
  source        VARCHAR(20) NOT NULL,                -- apple_health | health_connect
  name          VARCHAR(120) NOT NULL DEFAULT '',
  scopes        VARCHAR(1000) NOT NULL DEFAULT '[]', -- JSON: data types the person allowed
  connected_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_sync_at  DATETIME NULL,
  revoked_at    DATETIME NULL,
  INDEX devices_user (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE health_samples (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  device_id   INT,
  type        VARCHAR(16) NOT NULL,                  -- steps | active_kcal | resting_hr | avg_hr | sleep_min | distance_m
  start_at    VARCHAR(19) NOT NULL,                  -- app local time, YYYY-MM-DDTHH:MM:SS
  end_at      VARCHAR(19) NOT NULL,
  value       DOUBLE NOT NULL,
  origin      VARCHAR(120) NOT NULL DEFAULT '',
  external_id VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY health_samples_external (user_id, external_id),
  INDEX health_samples_user (user_id, type, start_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

CREATE TABLE sync_runs (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  device_id   INT NOT NULL,
  started_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  received    INT NOT NULL DEFAULT 0,
  inserted    INT NOT NULL DEFAULT 0,
  status      VARCHAR(16) NOT NULL,                  -- ok | partial | error
  error       TEXT,
  FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- ------------------------------------------------------------------ uploaded files
-- Photos, videos and documents live in the database (the free server has no permanent disk).
-- Split in chunks: TiDB limits one row to a few MB.
CREATE TABLE files (
  name       VARCHAR(80) COLLATE utf8mb4_bin PRIMARY KEY,                -- random name chosen by the server (uuid + extension)
  mime       VARCHAR(80) NOT NULL,
  size       INT NOT NULL,
  chunks     INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;
CREATE TABLE file_chunks (
  name  VARCHAR(80) COLLATE utf8mb4_bin NOT NULL,
  seq   INT NOT NULL,
  data  MEDIUMBLOB NOT NULL,
  PRIMARY KEY (name, seq),
  FOREIGN KEY (name) REFERENCES files(name) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci /*T![auto_id_cache] AUTO_ID_CACHE=1 */;
