
import { db, DB_FILE } from "../src/db/database.js";

console.log(`Database file: ${DB_FILE}\n`);

console.log("USERS (passwords are stored as bcrypt hashes, never as plain text)");
console.table(
  db.prepare(`SELECT id, username, substr(password_hash, 1, 20) || '…' AS password_hash, created_at FROM users`).all()
);

console.log("LEVEL PROGRESS (each player has their own rows)");
console.table(
  db.prepare(`
    SELECT u.username, p.level_id, p.best_distance, p.stars, p.completed
    FROM level_progress p JOIN users u ON u.id = p.user_id
    ORDER BY u.username, p.level_id
  `).all()
);

console.log("LAST 10 RUNS");
console.table(
  db.prepare(`
    SELECT r.id, u.username, r.level_id, r.score, r.distance, r.completed, r.played_at
    FROM runs r JOIN users u ON u.id = r.user_id
    ORDER BY r.id DESC LIMIT 10
  `).all()
);

console.log(`Active login sessions: ${db.prepare(`SELECT COUNT(*) AS n FROM sessions WHERE expires > ?`).get(Date.now()).n}`);
