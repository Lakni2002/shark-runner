
import Database from "better-sqlite3";
import fs from "fs";
import { fileURLToPath } from "url";

// The database is ONE file: server/data/shark-runner.db (data/ is in .gitignore – never pushed to GitHub)
const DATA_DIR = fileURLToPath(new URL("../../data/", import.meta.url));
fs.mkdirSync(DATA_DIR, { recursive: true });
export const DB_FILE = DATA_DIR + "shark-runner.db";

export const db = new Database(DB_FILE);
db.pragma("journal_mode = WAL"); // faster, safer writes
db.pragma("foreign_keys = ON"); // make the REFERENCES rules below really work

// Create the tables if they don't exist yet (safe to run every time the server starts)
db.exec(`
  -- One row per player (their virtual identity)
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT    NOT NULL UNIQUE COLLATE NOCASE,  -- "Shark" and "shark" count as the same name
    password_hash TEXT    NOT NULL,                        -- bcrypt hash, never the real password
    created_at    TEXT    NOT NULL
  );

  -- One row per player per level they have played: best result + completed or not
  CREATE TABLE IF NOT EXISTS level_progress (
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    level_id      INTEGER NOT NULL CHECK (level_id BETWEEN 1 AND 4),
    best_distance INTEGER NOT NULL DEFAULT 0 CHECK (best_distance >= 0),
    stars         INTEGER NOT NULL DEFAULT 0 CHECK (stars BETWEEN 0 AND 3),
    completed     INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    PRIMARY KEY (user_id, level_id)                        -- only ONE row per player per level
  );

  -- One row per finished game (used for the leaderboard)
  CREATE TABLE IF NOT EXISTS runs (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    level_id  INTEGER NOT NULL CHECK (level_id BETWEEN 1 AND 4),
    score     INTEGER NOT NULL CHECK (score >= 0),
    distance  INTEGER NOT NULL CHECK (distance >= 0),
    completed INTEGER NOT NULL CHECK (completed IN (0, 1)),
    played_at TEXT    NOT NULL                             -- e.g. 2026-11-10T08:30:00.000Z
  );
  CREATE INDEX IF NOT EXISTS idx_runs_user   ON runs(user_id);
  CREATE INDEX IF NOT EXISTS idx_runs_played ON runs(played_at);

  -- Login sessions (so a server restart does not log everyone out)
  CREATE TABLE IF NOT EXISTS sessions (
    sid     TEXT    PRIMARY KEY,   -- the random id that is inside the browser's cookie
    data    TEXT    NOT NULL,      -- who is logged in (JSON)
    expires INTEGER NOT NULL       -- when the session ends (milliseconds)
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires);
`);
