
import { db } from "../db/database.js";

// "?" placeholders: the value is sent separately from the SQL, so typed text can never
// change the SQL itself (this stops SQL injection attacks)
const findByName = db.prepare(`
  SELECT id, username, password_hash AS passwordHash, created_at AS createdAt
  FROM users
  WHERE username = ?
`);
const insertUser = db.prepare(`INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)`);

export async function findUser(username) {
  return findByName.get(username) || null; // COLLATE NOCASE: "SHARK" finds "shark"
}

export async function createUser(username, passwordHash) {
  const createdAt = new Date().toISOString();
  const result = insertUser.run(username, passwordHash, createdAt);
  return { id: Number(result.lastInsertRowid), username, passwordHash, createdAt };
}
