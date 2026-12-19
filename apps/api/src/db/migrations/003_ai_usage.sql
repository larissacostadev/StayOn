-- Assistant usage per person per day: enforces the daily limits and shows how much of the free quota is used.
CREATE TABLE ai_usage (
  day           TEXT NOT NULL,                    -- YYYY-MM-DD
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requests      INTEGER NOT NULL DEFAULT 0,
  input_tokens  INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, user_id)
);
CREATE INDEX ai_usage_day ON ai_usage(day);
