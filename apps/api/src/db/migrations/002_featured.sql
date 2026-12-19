-- Perfis sugeridos: contas novas já começam seguindo e aparecem em "Sugestões para seguir".
ALTER TABLE profiles ADD COLUMN featured TINYINT NOT NULL DEFAULT 0;
