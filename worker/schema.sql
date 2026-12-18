CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT NOT NULL,
  day TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  value INTEGER NOT NULL,
  ip TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scores_board ON scores (mode, day, value);
CREATE INDEX IF NOT EXISTS idx_scores_ip ON scores (ip, created);
