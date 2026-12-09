-- Noodle Ranker accounts and community data (Cloudflare D1 / SQLite)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  pw_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS userdata (
  user_id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS checkins (
  user_id TEXT NOT NULL,
  noodle_key TEXT NOT NULL,
  rating INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (user_id, noodle_key)
);
CREATE INDEX IF NOT EXISTS checkins_key ON checkins(noodle_key);
CREATE TABLE IF NOT EXISTS lists (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  name TEXT,
  data TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  barcode TEXT,
  brand TEXT NOT NULL,
  name TEXT NOT NULL,
  store TEXT,
  price REAL,
  count INTEGER,
  photo TEXT,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS submissions_barcode ON submissions(barcode);
CREATE TABLE IF NOT EXISTS attempts (
  key TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  reset INTEGER NOT NULL
);
