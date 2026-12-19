-- Grupos da biblioteca mais claros: "Core" vira "Abdômen e core"; os exercícios de "Pernas" vão para "Quadríceps".
UPDATE exercises SET muscle_group = 'Abdômen e core' WHERE owner_id IS NULL AND muscle_group = 'Core';
UPDATE exercises SET muscle_group = 'Quadríceps' WHERE owner_id IS NULL AND muscle_group = 'Pernas';
