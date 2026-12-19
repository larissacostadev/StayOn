-- Health integrations: data read on the phone (Apple Saúde / Health Connect) and sent to the API in batches.
-- Watches and bands (Apple Watch, Mi Band / Redmi, Amazfit, Garmin via its app) and smart scales reach the app
-- through those two hubs. Every sample is the person's own data; nothing here is simulated.

-- One row per connected source on one phone.
CREATE TABLE devices (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source        TEXT NOT NULL CHECK (source IN ('apple_health', 'health_connect')),
  name          TEXT NOT NULL DEFAULT '',            -- e.g. "iPhone da Bia"
  scopes        TEXT NOT NULL DEFAULT '[]',          -- JSON: data types the person allowed
  connected_at  TEXT NOT NULL DEFAULT (datetime('now')),
  last_sync_at  TEXT,
  revoked_at    TEXT
);
CREATE INDEX devices_user ON devices(user_id);

-- Daily totals and point readings. external_id comes from the hub, so a resend never duplicates.
CREATE TABLE health_samples (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id   INTEGER REFERENCES devices(id) ON DELETE SET NULL,
  type        TEXT NOT NULL CHECK (type IN ('steps', 'active_kcal', 'resting_hr', 'avg_hr', 'sleep_min', 'distance_m')),
  start_at    TEXT NOT NULL,                         -- app local time, YYYY-MM-DDTHH:MM:SS
  end_at      TEXT NOT NULL,
  value       REAL NOT NULL,
  origin      TEXT NOT NULL DEFAULT '',              -- app/watch that recorded it (e.g. "Zepp Life", "Apple Watch")
  external_id TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, external_id)
);
CREATE INDEX health_samples_user ON health_samples(user_id, type, start_at);

-- Each upload, for support and to show "última sincronização".
CREATE TABLE sync_runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id   INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  started_at  TEXT NOT NULL DEFAULT (datetime('now')),
  received    INTEGER NOT NULL DEFAULT 0,
  inserted    INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL CHECK (status IN ('ok', 'partial', 'error')),
  error       TEXT
);

-- Workouts and weigh-ins from the hubs become regular activities and measurements, without duplicates.
ALTER TABLE activities ADD COLUMN external_id TEXT;
CREATE UNIQUE INDEX activities_external ON activities(user_id, external_id) WHERE external_id IS NOT NULL;
ALTER TABLE measurements ADD COLUMN external_id TEXT;
CREATE UNIQUE INDEX measurements_external ON measurements(user_id, external_id) WHERE external_id IS NOT NULL;
