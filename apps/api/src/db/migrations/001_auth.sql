-- Authentication: sessions, one-time codes, login throttling and a security audit log.
ALTER TABLE users ADD COLUMN email_verified_at TEXT;

-- One row per signed-in device. Only SHA-256 hashes of the tokens are stored.
CREATE TABLE sessions (
  id                 TEXT PRIMARY KEY,               -- random public id (to list and revoke)
  user_id            INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  access_hash        TEXT NOT NULL UNIQUE,
  access_expires_at  INTEGER NOT NULL,               -- epoch ms
  refresh_hash       TEXT NOT NULL UNIQUE,
  prev_refresh_hash  TEXT,                           -- last rotated refresh token: reuse = theft, revoke
  refresh_expires_at INTEGER NOT NULL,
  device             TEXT NOT NULL DEFAULT '',
  ip                 TEXT NOT NULL DEFAULT '',
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at       TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at         TEXT
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_prev ON sessions(prev_refresh_hash);

-- Password reset and e-mail verification codes: hashed (HMAC), short-lived, single use.
CREATE TABLE auth_codes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose    TEXT NOT NULL CHECK (purpose IN ('reset', 'verify')),
  code_hash  TEXT NOT NULL,
  expires_at INTEGER NOT NULL,                       -- epoch ms
  attempts   INTEGER NOT NULL DEFAULT 0,
  used_at    TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX auth_codes_user ON auth_codes(user_id, purpose);

-- Failed sign-ins and code requests, by hashed e-mail or IP, for throttling.
CREATE TABLE auth_events (
  key  TEXT NOT NULL,                                -- e.g. login:<sha256(email)>, forgot:<sha256(email)>
  at   INTEGER NOT NULL                              -- epoch ms
);
CREATE INDEX auth_events_key ON auth_events(key, at);

-- Security-relevant events. Never stores passwords, tokens or codes.
CREATE TABLE audit_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  event      TEXT NOT NULL,
  ip         TEXT NOT NULL DEFAULT '',
  meta       TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX audit_log_user ON audit_log(user_id, created_at);
