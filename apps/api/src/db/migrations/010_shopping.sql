-- Shopping lists (one per user and kind: 'week' or 'month'): what was ticked, the person's own items,
-- when the list started and when the shopping was saved (UTC ISO strings). Keys are the item keys of services/shopping.ts.
CREATE TABLE shopping_lists (
  user_id    INT NOT NULL,
  kind       VARCHAR(10) NOT NULL,
  checked    TEXT NOT NULL,
  custom     TEXT NOT NULL,
  started_at VARCHAR(30) NOT NULL,
  saved_at   VARCHAR(30),
  PRIMARY KEY (user_id, kind),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;
