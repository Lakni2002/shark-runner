
import fs from "fs";
import { fileURLToPath } from "url";
import { db, DB_FILE } from "../src/db/database.js";

const DATA_DIR = fileURLToPath(new URL("../data/", import.meta.url));
const readJson = (name, empty) => {
  try {
    return JSON.parse(fs.readFileSync(DATA_DIR + name, "utf8"));
  } catch {
    return empty; // file missing → nothing to import
  }
};

const users = readJson("users.json", []);
const progress = readJson("progress.json", {});
const runs = readJson("runs.json", []);

const findUser = db.prepare(`SELECT id FROM users WHERE username = ?`);
const insertUser = db.prepare(`INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)`);
const insertProgress = db.prepare(`
  INSERT OR IGNORE INTO level_progress (user_id, level_id, best_distance, stars, completed) VALUES (?, ?, ?, ?, ?)
`);
const insertRun = db.prepare(`
  INSERT INTO runs (user_id, level_id, score, distance, completed, played_at) VALUES (?, ?, ?, ?, ?, ?)
`);

let copiedUsers = 0, copiedLevels = 0, copiedRuns = 0, skipped = 0;

// transaction = everything is saved together, or nothing is saved if something goes wrong
db.transaction(() => {
  for (const user of users) {
    if (findUser.get(user.username)) {
      skipped++;
      continue;
    }
    const newId = Number(insertUser.run(user.username, user.passwordHash, user.createdAt || new Date().toISOString()).lastInsertRowid);
    copiedUsers++;

    // Level progress: { unlocked, best: { "1": { distance, stars } } }
    const p = progress[user.id];
    if (p) {
      for (const [levelId, best] of Object.entries(p.best || {})) {
        const level = Number(levelId);
        insertProgress.run(newId, level, best.distance || 0, best.stars || 0, level < p.unlocked ? 1 : 0);
        copiedLevels++;
      }
    }

    // Runs (for the leaderboard)
    for (const run of runs.filter((r) => r.userId === user.id)) {
      insertRun.run(newId, run.levelId, run.score, run.distance, run.completed ? 1 : 0, run.date);
      copiedRuns++;
    }
  }
})();

console.log(`Database: ${DB_FILE}`);
console.log(`Copied ${copiedUsers} players, ${copiedLevels} level results, ${copiedRuns} runs. Skipped ${skipped} players already in the database.`);
