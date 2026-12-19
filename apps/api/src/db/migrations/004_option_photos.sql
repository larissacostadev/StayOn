-- Foto e observação ("opção de preparo") em cada opção/substituição da refeição.
ALTER TABLE meal_options ADD COLUMN photo_url VARCHAR(300) NULL, ADD COLUMN note VARCHAR(4000) NOT NULL DEFAULT '';
UPDATE meal_options SET photo_url = '/static/food/ovos-pao.jpg' WHERE photo_url IS NULL AND title = 'Pão com ovos mexidos';
UPDATE meal_options SET photo_url = '/static/food/iogurte-granola.jpg' WHERE photo_url IS NULL AND title IN ('Iogurte com granola', 'Iogurte natural com granola');
UPDATE meal_options SET photo_url = '/static/food/banana-pasta-amendoim.jpg' WHERE photo_url IS NULL AND title = 'Banana com pasta de amendoim';
