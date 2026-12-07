CREATE TABLE video_status (
  exercise_id TEXT PRIMARY KEY,
  youtube_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok','broken','not_embeddable')),
  checked_at TEXT NOT NULL
);
