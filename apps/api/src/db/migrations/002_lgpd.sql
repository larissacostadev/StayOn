-- LGPD: consent history. Append-only: the current state of a purpose is its latest row.
-- terms  = Termos de Uso + Política de Privacidade
-- health = tratamento de dados de saúde (dado sensível, art. 11 da LGPD): medidas, refeições, água, exames
-- ai     = enviar dados ao assistente de IA (usado na Fase 7)
CREATE TABLE consents (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose    TEXT NOT NULL CHECK (purpose IN ('terms', 'health', 'ai')),
  version    TEXT NOT NULL,
  granted    INTEGER NOT NULL CHECK (granted IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX consents_user ON consents(user_id, purpose, id);

-- Accounts that existed before this migration accepted terms and used health features under the old flow:
-- record that, so nothing stops working. They can withdraw it in Configurações.
INSERT INTO consents (user_id, purpose, version, granted) SELECT id, 'terms', 'pre-2026-12', 1 FROM users;
INSERT INTO consents (user_id, purpose, version, granted) SELECT id, 'health', 'pre-2026-12', 1 FROM users;
