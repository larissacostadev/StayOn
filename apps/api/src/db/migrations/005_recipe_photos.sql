-- Foto de cada receita (fotos grátis do Pexels guardadas em static/food).
ALTER TABLE recipes ADD COLUMN photo_url VARCHAR(300) NULL;
UPDATE recipes SET photo_url = CASE slug
  WHEN 'crepioca' THEN '/static/food/crepioca-recheada.jpg'
  WHEN 'panqueca' THEN '/static/food/panqueca-banana.jpg'
  WHEN 'acai' THEN '/static/food/acai.jpg'
  WHEN 'cafe-proteico' THEN '/static/food/cafe-proteico.jpg'
  WHEN 'pao-de-mel' THEN '/static/food/pao-de-mel.jpg'
  WHEN 'overnight' THEN '/static/food/overnight-oats.jpg'
  ELSE photo_url END
WHERE photo_url IS NULL;
