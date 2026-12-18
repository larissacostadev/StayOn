-- StayOn MVP — SQLite schema
-- Every record that belongs to a person points to users(id), so real auth can be added later.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'pro')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id          INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name     TEXT NOT NULL,
  full_name        TEXT,
  username         TEXT NOT NULL UNIQUE,
  initials         TEXT NOT NULL,
  bio              TEXT NOT NULL DEFAULT '',
  city             TEXT NOT NULL DEFAULT '',
  avatar_url       TEXT,
  avatar_tone      TEXT NOT NULL DEFAULT 'damasco',
  level            TEXT NOT NULL DEFAULT 'Iniciante',
  focus_modality   TEXT,
  modalities       TEXT NOT NULL DEFAULT '[]',   -- JSON array
  goals            TEXT NOT NULL DEFAULT '[]',   -- JSON array
  training_days    TEXT NOT NULL DEFAULT '[]',   -- JSON array of weekday indexes 0..6 (0 = segunda)
  reminder_slot    TEXT,
  phone            TEXT,
  birth_date       TEXT,
  sex              TEXT,
  height_cm        REAL,
  address          TEXT NOT NULL DEFAULT '{}',   -- JSON
  show_level       INTEGER NOT NULL DEFAULT 1,
  show_streak      INTEGER NOT NULL DEFAULT 1,
  theme            TEXT NOT NULL DEFAULT 'auto' CHECK (theme IN ('light', 'dark', 'auto')),
  color_theme      TEXT NOT NULL DEFAULT 'aurora' CHECK (color_theme IN ('aurora', 'brasa')),
  units_distance   TEXT NOT NULL DEFAULT 'km',
  units_weight     TEXT NOT NULL DEFAULT 'kg',
  notifications    TEXT NOT NULL DEFAULT '{"reminders":true,"messages":true,"reactions":true,"news":false}',
  privacy          TEXT NOT NULL DEFAULT 'public' CHECK (privacy IN ('public', 'followers')),
  hide_route_ends  INTEGER NOT NULL DEFAULT 1,
  weekly_goal      INTEGER NOT NULL DEFAULT 5,
  pro_title        TEXT,
  onboarding_done  INTEGER NOT NULL DEFAULT 0,
  password_changed_at TEXT
);

CREATE TABLE IF NOT EXISTS follows (
  follower_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (follower_id, following_id)
);

-- Professional ↔ client link (personal trainer or nutritionist)
CREATE TABLE IF NOT EXISTS coaching (
  pro_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('training', 'nutrition')),
  invite_code TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (pro_id, client_id, kind)
);

-- Exercise library. owner_id NULL = StayOn library; otherwise created by a user or pro.
CREATE TABLE IF NOT EXISTS exercises (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id      INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  muscle_group  TEXT NOT NULL,
  category      TEXT NOT NULL,
  equipment     TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  instructions  TEXT NOT NULL DEFAULT '',
  media_url     TEXT,
  media_url_2   TEXT,
  difficulty    TEXT NOT NULL DEFAULT 'Iniciante',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS workouts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_id   INTEGER REFERENCES users(id) ON DELETE SET NULL, -- the pro who wrote it, or the user
  letter      TEXT,
  name        TEXT NOT NULL,
  modality    TEXT NOT NULL DEFAULT 'Musculação',
  weekday     INTEGER,            -- 0 = segunda … 6 = domingo
  est_minutes INTEGER,
  notes       TEXT NOT NULL DEFAULT '',
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS workout_exercises (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  workout_id     INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_id    INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  position       INTEGER NOT NULL DEFAULT 0,
  sets           INTEGER NOT NULL DEFAULT 3,
  reps           TEXT NOT NULL DEFAULT '10',
  rest_seconds   INTEGER NOT NULL DEFAULT 60 CHECK (rest_seconds BETWEEN 15 AND 300),
  target_load_kg REAL,
  notes          TEXT NOT NULL DEFAULT ''
);

-- Structured sessions for endurance plans (run/swim/bike/Hyrox) in the hybrid week
CREATE TABLE IF NOT EXISTS plan_sessions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  date        TEXT NOT NULL,
  modality    TEXT NOT NULL,
  title       TEXT NOT NULL,
  workout_id  INTEGER REFERENCES workouts(id) ON DELETE SET NULL,
  blocks      TEXT NOT NULL DEFAULT '[]', -- JSON [{tag,title,detail,tone}]
  notes       TEXT NOT NULL DEFAULT '',
  est_minutes INTEGER
);

CREATE TABLE IF NOT EXISTS activities (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id            INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type               TEXT NOT NULL,             -- run, walk, bike, gym, functional, hyrox, swim, yoga, other
  title              TEXT NOT NULL,
  description        TEXT NOT NULL DEFAULT '',
  place              TEXT NOT NULL DEFAULT '',
  started_at         TEXT NOT NULL,
  duration_s         INTEGER NOT NULL DEFAULT 0,
  distance_m         REAL,
  calories           INTEGER,
  elevation_gain_m   REAL,
  elevation_max_m    REAL,
  avg_hr             INTEGER,
  sets_count         INTEGER,
  volume_kg          REAL,
  workout_id         INTEGER REFERENCES workouts(id) ON DELETE SET NULL,
  visibility         TEXT NOT NULL DEFAULT 'followers' CHECK (visibility IN ('followers', 'coach', 'private')),
  is_pr              INTEGER NOT NULL DEFAULT 0,
  pr_label           TEXT,
  route              TEXT,                      -- JSON [[lat, lng], …] recorded by the phone GPS
  completion         TEXT,                      -- JSON {done, total, missing:[{name, setsDone, setsTarget}]} for plan workouts
  created_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS set_logs (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workout_exercise_id INTEGER REFERENCES workout_exercises(id) ON DELETE SET NULL,
  exercise_id         INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  activity_id         INTEGER REFERENCES activities(id) ON DELETE CASCADE,
  session_date        TEXT NOT NULL,
  set_number          INTEGER NOT NULL,
  reps                INTEGER,
  load_kg             REAL,
  done                INTEGER NOT NULL DEFAULT 1,
  created_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS posts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_id INTEGER REFERENCES activities(id) ON DELETE SET NULL,
  kind        TEXT NOT NULL DEFAULT 'activity' CHECK (kind IN ('activity', 'text', 'achievement')),
  title       TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL DEFAULT '',
  achievement_code TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT
);

CREATE TABLE IF NOT EXISTS post_media (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id  INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  url      TEXT NOT NULL,
  type     TEXT NOT NULL DEFAULT 'image',
  position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS likes (       -- "Tá on"
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS nutrition_targets (
  user_id   INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  kcal      INTEGER NOT NULL,
  protein_g INTEGER NOT NULL,
  carbs_g   INTEGER NOT NULL,
  fat_g     INTEGER NOT NULL,
  water_ml  INTEGER NOT NULL DEFAULT 2500,
  free_meals INTEGER NOT NULL DEFAULT 1, -- free meals allowed per week
  note      TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS meals (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  time      TEXT NOT NULL,              -- HH:MM
  name      TEXT NOT NULL,
  items     TEXT NOT NULL,
  kcal      INTEGER NOT NULL DEFAULT 0,
  protein_g INTEGER NOT NULL DEFAULT 0,
  carbs_g   INTEGER NOT NULL DEFAULT 0,
  fat_g     INTEGER NOT NULL DEFAULT 0,
  foods     TEXT,                       -- JSON [{foodId, name, measure, grams, qty, kcal, proteinG, carbsG, fatG}] set by the nutritionist
  position  INTEGER NOT NULL DEFAULT 0
);

-- Food list for diets. owner_id NULL = StayOn list; otherwise registered by a professional. Values are per portion (measure / grams).
CREATE TABLE IF NOT EXISTS foods (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id   INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  measure    TEXT NOT NULL,
  grams      TEXT NOT NULL DEFAULT '',
  kcal       REAL NOT NULL,
  protein_g  REAL NOT NULL DEFAULT 0,
  carbs_g    REAL NOT NULL DEFAULT 0,
  fat_g      REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS meal_logs (
  meal_id   INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date      TEXT NOT NULL,
  option_id INTEGER REFERENCES meal_options(id) ON DELETE SET NULL,
  photo_url TEXT,
  free      INTEGER NOT NULL DEFAULT 0,  -- "refeição livre": ate something outside the plan
  free_note TEXT,
  PRIMARY KEY (meal_id, date)
);

-- Recipes (library when author_id is NULL). ingredients/steps are JSON arrays.
CREATE TABLE IF NOT EXISTS recipes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  slug        TEXT UNIQUE,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  minutes     INTEGER NOT NULL DEFAULT 10,
  difficulty  TEXT NOT NULL DEFAULT 'Fácil',
  portion     TEXT NOT NULL DEFAULT '',
  ingredients TEXT NOT NULL DEFAULT '[]',
  steps       TEXT NOT NULL DEFAULT '[]',
  tip         TEXT NOT NULL DEFAULT ''
);

-- Recipes a person marked with the heart.
CREATE TABLE IF NOT EXISTS recipe_favorites (
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, recipe_id)
);

-- Equivalent options the nutritionist allows for a meal. extras is a JSON array of ingredients outside the recipe.
CREATE TABLE IF NOT EXISTS meal_options (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  meal_id    INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  position   INTEGER NOT NULL DEFAULT 0,
  title      TEXT NOT NULL,
  recipe_id  INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
  extras     TEXT NOT NULL DEFAULT '[]',
  is_default INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS water_logs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date       TEXT NOT NULL,
  ml         INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS measurements (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date          TEXT NOT NULL,
  source        TEXT NOT NULL DEFAULT 'manual',   -- manual | scale
  weight_kg     REAL,
  body_fat_pct  REAL,
  muscle_kg     REAL,
  fat_kg        REAL,
  water_pct     REAL,
  waist_cm      REAL,
  hip_cm        REAL,
  arm_cm        REAL,
  thigh_cm      REAL,
  chest_cm      REAL,
  calf_cm       REAL,
  visceral_fat  REAL,                             -- bioimpedance visceral fat level
  bmr_kcal      REAL,                             -- basal metabolic rate from the scale
  author_id     INTEGER REFERENCES users(id) ON DELETE SET NULL  -- professional who recorded it (NULL = the person)
);

CREATE TABLE IF NOT EXISTS challenges (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  title          TEXT NOT NULL,
  description    TEXT NOT NULL,
  modality       TEXT NOT NULL,
  goal_km        REAL NOT NULL,
  max_sessions   INTEGER,
  ends_at        TEXT NOT NULL,
  physical_medal INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS challenge_participants (
  challenge_id INTEGER NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  progress_km  REAL NOT NULL DEFAULT 0,
  joined_at    TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (challenge_id, user_id)
);

CREATE TABLE IF NOT EXISTS achievements (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  code   TEXT NOT NULL UNIQUE,
  title  TEXT NOT NULL,
  icon   TEXT NOT NULL,
  kind   TEXT NOT NULL DEFAULT 'medal' CHECK (kind IN ('medal', 'badge'))
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id INTEGER NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at      TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, achievement_id)
);

-- Direct messages (user ↔ professional, groups)
CREATE TABLE IF NOT EXISTS conversations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT,
  is_group   INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS conversation_members (
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_at    TEXT,
  PRIMARY KEY (conversation_id, user_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body            TEXT NOT NULL,
  attachment      TEXT,              -- JSON (e.g. shared workout)
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- AI assistant ("On")
CREATE TABLE IF NOT EXISTS ai_conversations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS ai_messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content         TEXT NOT NULL,
  cards           TEXT NOT NULL DEFAULT '[]', -- JSON rich cards for the UI
  provider        TEXT NOT NULL DEFAULT 'demo',
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Consultations between a client and their professional (video, voice call or in person) to review the plan.
CREATE TABLE IF NOT EXISTS consultations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pro_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  starts_at  TEXT NOT NULL,              -- YYYY-MM-DDTHH:MM (local time)
  minutes    INTEGER NOT NULL DEFAULT 30,
  mode       TEXT NOT NULL CHECK (mode IN ('video', 'call', 'presencial')),
  reason     TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
  room       TEXT NOT NULL,              -- video room name
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Files a professional keeps about a client (exams, bioimpedance reports), with an AI summary.
CREATE TABLE IF NOT EXISTS client_files (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pro_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  kind       TEXT NOT NULL DEFAULT 'outro' CHECK (kind IN ('exame', 'bioimpedancia', 'avaliacao', 'outro')),
  note       TEXT NOT NULL DEFAULT '',
  url        TEXT NOT NULL,
  mime       TEXT NOT NULL,
  size       INTEGER NOT NULL DEFAULT 0,
  summary    TEXT NOT NULL DEFAULT '',
  provider   TEXT NOT NULL DEFAULT 'demo',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Questions a professional asks the AI about one client ("Como está indo a Camila?").
CREATE TABLE IF NOT EXISTS client_ai_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  pro_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content    TEXT NOT NULL,
  provider   TEXT NOT NULL DEFAULT 'demo',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_activities_user ON activities(user_id, started_at);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
CREATE INDEX IF NOT EXISTS idx_setlogs_ex ON set_logs(user_id, exercise_id, session_date);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);
