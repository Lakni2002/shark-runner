
import { Router } from "express";
import bcrypt from "bcryptjs";
import { findUser, createUser } from "../services/userStore.js";

const router = Router();
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

// Check what the user typed 
function validate(username, password) {
  if (typeof username !== "string" || !/^[A-Za-z0-9_]{3,20}$/.test(username)) {
    return "Username must be 3–20 letters, numbers or _";
  }
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters";
  }
  return null;
}

// Save who is logged in into the session
function startSession(req, user, remember) {
  req.session.user = { id: user.id, username: user.username };
  // Remember me = cookie lasts 30 days
  req.session.cookie.maxAge = remember ? THIRTY_DAYS : null;
}

// { username, password }
router.post("/register", async (req, res) => {
  const { username, password } = req.body;
  const problem = validate(username, password);
  if (problem) return res.status(400).json({ error: problem });

  if (await findUser(username)) {
    return res.status(409).json({ error: "That username is already taken" });
  }

  const passwordHash = await bcrypt.hash(password, 10); 
  const user = await createUser(username, passwordHash);
  startSession(req, user, false);
  res.status(201).json({ user: req.session.user });
});

//  { username, password, remember }
router.post("/login", async (req, res) => {
  const { username, password, remember } = req.body;
  const user = typeof username === "string" ? await findUser(username) : null;

  
  const ok = user && typeof password === "string" && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) return res.status(401).json({ error: "Wrong username or password" });

  // New session id after login 
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: "Could not start session" });
    startSession(req, user, Boolean(remember));
    res.json({ user: req.session.user });
  });
});

// logout
router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ ok: true });
  });
});


router.get("/me", (req, res) => {
  res.json({ user: req.session.user || null });
});

export default router;
