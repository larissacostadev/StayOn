-- Carga e repetições planejadas série por série: JSON [{"reps":"12","loadKg":20}, …] (uma linha por série).
ALTER TABLE workout_exercises ADD COLUMN set_plan VARCHAR(2000) NULL;
