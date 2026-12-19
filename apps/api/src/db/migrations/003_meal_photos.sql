-- Foto do prato e orientações da nutricionista em cada refeição (ex.: lista de vegetais livres, temperos).
ALTER TABLE meals ADD COLUMN photo_url VARCHAR(300) NULL, ADD COLUMN note VARCHAR(4000) NOT NULL DEFAULT '';
UPDATE meals SET photo_url = '/static/food/arroz-feijao-frango.jpg' WHERE photo_url IS NULL AND name = 'Almoço';
UPDATE meals SET photo_url = '/static/food/omelete.jpg' WHERE photo_url IS NULL AND name = 'Jantar' AND items LIKE 'Omelete%';
