CREATE TABLE IF NOT EXISTS scores (
  board TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  score INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (board, id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS by_score ON scores (board, score DESC, at, name);
CREATE TABLE IF NOT EXISTS feedback (
  mood INTEGER NOT NULL, -- 1 bored, 2 fine, 3 one more run
  text TEXT NOT NULL,
  runs INTEGER NOT NULL,
  best INTEGER NOT NULL,
  sheet INTEGER NOT NULL,
  input TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS runs (
  run INTEGER NOT NULL, -- how many runs this browser has started, this one included
  time REAL NOT NULL,
  score INTEGER NOT NULL,
  cut INTEGER NOT NULL,
  sheet INTEGER NOT NULL,
  daily INTEGER NOT NULL,
  input TEXT NOT NULL,
  at INTEGER NOT NULL
);

-- The other games: one feedback box and one play log for all of them. info is a small JSON object of numbers and short words.
CREATE TABLE IF NOT EXISTS said (
  game TEXT NOT NULL,
  mood INTEGER NOT NULL, -- 1 bored, 2 fine, 3 one more go
  text TEXT NOT NULL,
  info TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS plays (
  game TEXT NOT NULL,
  info TEXT NOT NULL,
  at INTEGER NOT NULL
);
