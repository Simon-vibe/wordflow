-- WordFlow D1 Schema
-- Run: wrangler d1 execute wordflow-db --file=./src/db/schema.sql

-- Users
CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  email       TEXT UNIQUE NOT NULL,
  password    TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

-- Wordlists
CREATE TABLE IF NOT EXISTS wordlists (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  slug         TEXT UNIQUE NOT NULL,
  description  TEXT,
  word_count   INTEGER DEFAULT 0,
  is_system    INTEGER DEFAULT 1,
  is_free      INTEGER DEFAULT 1,
  owner_id     TEXT,
  created_at   INTEGER NOT NULL
);

-- Words
CREATE TABLE IF NOT EXISTS words (
  id          TEXT PRIMARY KEY,
  word        TEXT NOT NULL,
  pos         TEXT NOT NULL,
  definition  TEXT NOT NULL,
  example     TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_words_word ON words(word);

-- Wordlist <-> Word association
CREATE TABLE IF NOT EXISTS wordlist_words (
  wordlist_id  TEXT NOT NULL,
  word_id      TEXT NOT NULL,
  sort_order   INTEGER NOT NULL,
  PRIMARY KEY (wordlist_id, word_id),
  FOREIGN KEY (wordlist_id) REFERENCES wordlists(id),
  FOREIGN KEY (word_id) REFERENCES words(id)
);

CREATE INDEX IF NOT EXISTS idx_wlw_wordlist ON wordlist_words(wordlist_id, sort_order);

-- User word progress (SM-2 core table)
CREATE TABLE IF NOT EXISTS user_word_progress (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL,
  word_id          TEXT NOT NULL,
  ease_factor      REAL DEFAULT 2.5,
  interval_days    INTEGER DEFAULT 1,
  repetitions      INTEGER DEFAULT 0,
  next_review_date TEXT NOT NULL,
  last_rating      TEXT,
  updated_at       INTEGER NOT NULL,
  UNIQUE(user_id, word_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (word_id) REFERENCES words(id)
);

CREATE INDEX IF NOT EXISTS idx_uwp_user_review ON user_word_progress(user_id, next_review_date);

-- User settings
CREATE TABLE IF NOT EXISTS user_settings (
  user_id              TEXT PRIMARY KEY,
  active_wordlist_id   TEXT,
  daily_new_words      INTEGER DEFAULT 20,
  daily_mode           TEXT DEFAULT 'dynamic',
  updated_at           INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (active_wordlist_id) REFERENCES wordlists(id)
);

-- AI question cache
CREATE TABLE IF NOT EXISTS ai_question_cache (
  id          TEXT PRIMARY KEY,
  word_id     TEXT NOT NULL,
  sentence    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  options     TEXT NOT NULL,
  hint        TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cache_word ON ai_question_cache(word_id);
