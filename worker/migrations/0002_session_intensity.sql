ALTER TABLE workout_sessions ADD COLUMN intensity TEXT
  CHECK (intensity IS NULL OR intensity IN ('calm','standard','dynamic'));
