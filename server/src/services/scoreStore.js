
import { db } from "../db/database.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const insertRun = db.prepare(`
  INSERT INTO runs (user_id, level_id, score, distance, completed, played_at)
  VALUES (@userId, @levelId, @score, @distance, @completed, @playedAt)
`);

// One row per player: best score, best distance, highest level, and the date of their best score.
// JOIN users = get the player's name from the users table.
const selectPlayers = db.prepare(`
  SELECT
    u.id              AS userId,
    u.username        AS username,
    MAX(r.score)      AS score,
    MAX(r.distance)   AS bestDistance,
    MAX(r.level_id)   AS levelReached,
    (SELECT r2.played_at FROM runs r2
      WHERE r2.user_id = u.id AND r2.played_at >= @since
        AND (@levelId IS NULL OR r2.level_id = @levelId)
      ORDER BY r2.score DESC, r2.played_at ASC
      LIMIT 1)        AS date
  FROM runs r
  JOIN users u ON u.id = r.user_id
  WHERE r.played_at >= @since
    AND (@levelId IS NULL OR r.level_id = @levelId)
  GROUP BY u.id
  ORDER BY score DESC, bestDistance DESC, date ASC
`);

// Save one finished run (level complete or game over).
// (username is not saved here – it is already in the users table)
export async function addRun({ userId, levelId, score, distance, completed }) {
  insertRun.run({ userId, levelId, score, distance, completed: completed ? 1 : 0, playedAt: new Date().toISOString() });
}

// Build one page of the leaderboard.
// period: "all" | "week"   levelId: number | null   search: text   page: 1, 2, 3…
export async function getLeaderboard({ period, levelId, search, page, pageSize, currentUserId }) {
  const since = period === "week" ? new Date(Date.now() - WEEK_MS).toISOString() : "";

  // 1. The database groups and sorts the players; we add the rank number
  const ranked = selectPlayers.all({ since, levelId }).map((p, i) => ({ ...p, rank: i + 1 }));

  // 2. Search by name (after ranking, so players keep their real rank)
  const term = search.trim().toLowerCase();
  const found = term ? ranked.filter((p) => p.username.toLowerCase().includes(term)) : ranked;

  // 3. Cut out the requested page
  const totalPages = Math.max(1, Math.ceil(found.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;

  // Only send what the page needs (no user ids)
  const toRow = (p) => ({
    rank: p.rank,
    username: p.username,
    score: p.score,
    bestDistance: p.bestDistance,
    levelReached: p.levelReached,
    date: p.date.slice(0, 10), // "2026-11-10"
    isMe: p.userId === currentUserId,
  });

  const me = ranked.find((p) => p.userId === currentUserId);
  return {
    rows: found.slice(start, start + pageSize).map(toRow),
    total: found.length,
    page: safePage,
    totalPages,
    me: me ? toRow(me) : null, // the logged-in player's own rank, even if not on this page
  };
}
