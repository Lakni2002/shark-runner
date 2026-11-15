
import { db } from "../db/database.js";

const selectProgress = db.prepare(`
  SELECT level_id, best_distance, stars, completed
  FROM level_progress
  WHERE user_id = ?
`);

// "UPSERT": add the row, or if this player already has a row for this level, keep the BEST values
const upsertResult = db.prepare(`
  INSERT INTO level_progress (user_id, level_id, best_distance, stars, completed)
  VALUES (@userId, @levelId, @distance, @stars, @completed)
  ON CONFLICT (user_id, level_id) DO UPDATE SET
    best_distance = MAX(best_distance, excluded.best_distance),
    stars         = MAX(stars, excluded.stars),
    completed     = MAX(completed, excluded.completed)
`);

// → { unlocked: 2, best: { 1: { distance: 500, stars: 3 } } }
export async function getProgress(userId) {
  const rows = selectProgress.all(userId);
  const best = {};
  let highestCompleted = 0;
  for (const row of rows) {
    best[row.level_id] = { distance: row.best_distance, stars: row.stars };
    if (row.completed) highestCompleted = Math.max(highestCompleted, row.level_id);
  }
  // A new player has no rows → only level 1 is unlocked
  return { unlocked: highestCompleted + 1, best };
}

// Save a finished run: keep the best distance/stars; completing a level unlocks the next one
export async function saveLevelResult(userId, levelId, { distance, stars, completed }) {
  upsertResult.run({ userId, levelId, distance, stars, completed: completed ? 1 : 0 });
  return getProgress(userId);
}
