
import session from "express-session";
import { db } from "../db/database.js";

const ONE_DAY = 24 * 60 * 60 * 1000;

const selectSession = db.prepare(`SELECT data FROM sessions WHERE sid = ? AND expires > ?`);
const upsertSession = db.prepare(`
  INSERT INTO sessions (sid, data, expires) VALUES (?, ?, ?)
  ON CONFLICT (sid) DO UPDATE SET data = excluded.data, expires = excluded.expires
`);
const deleteSession = db.prepare(`DELETE FROM sessions WHERE sid = ?`);
const touchSession = db.prepare(`UPDATE sessions SET expires = ? WHERE sid = ?`);
const deleteExpired = db.prepare(`DELETE FROM sessions WHERE expires <= ?`);

// When does this session end? "Remember me" → the cookie's date; otherwise keep it 1 day on the server
const expiryOf = (sess) => (sess?.cookie?.expires ? new Date(sess.cookie.expires).getTime() : Date.now() + ONE_DAY);

export default class SqliteSessionStore extends session.Store {
  constructor() {
    super();
    // Clean out old sessions once an hour (unref = this timer never keeps the server alive on its own)
    setInterval(() => deleteExpired.run(Date.now()), 60 * 60 * 1000).unref();
  }

  get(sid, callback) {
    try {
      const row = selectSession.get(sid, Date.now());
      callback(null, row ? JSON.parse(row.data) : null);
    } catch (err) {
      callback(err);
    }
  }

  set(sid, sess, callback) {
    try {
      upsertSession.run(sid, JSON.stringify(sess), expiryOf(sess));
      callback?.(null);
    } catch (err) {
      callback?.(err);
    }
  }

  destroy(sid, callback) {
    try {
      deleteSession.run(sid);
      callback?.(null);
    } catch (err) {
      callback?.(err);
    }
  }

  touch(sid, sess, callback) {
    try {
      touchSession.run(expiryOf(sess), sid);
      callback?.(null);
    } catch (err) {
      callback?.(err);
    }
  }
}
