-- JSON map: sensitive area -> date (YYYY-MM-DD) since it has been avoided, for the 14-day question.
ALTER TABLE user_settings ADD COLUMN avoid_since TEXT NOT NULL DEFAULT '{}';
