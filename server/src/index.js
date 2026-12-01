
import express from "express";
import session from "express-session";
import SqliteSessionStore from "./services/sessionStore.js";
import authRoutes from "./routes/authRoutes.js";
import progressRoutes from "./routes/progressRoutes.js";
import puzzleRoutes from "./routes/puzzleRoutes.js";
import leaderboardRoutes from "./routes/leaderboardRoutes.js";
import seaRoutes from "./routes/seaRoutes.js";

const app = express();
const PORT = 3000;

app.use(express.json()); 

app.use(
  session({
    store: new SqliteSessionStore(), // sessions are saved in the SQLite database
    secret: process.env.SESSION_SECRET || "change-this-secret-in-production",
    resave: false,
    saveUninitialized: false, // no cookie until someone logs in
    cookie: {
      httpOnly: true, 
      sameSite: "lax", 
      
    },
  })
);

// Routes 
app.use("/api/auth", authRoutes);
app.use("/api/progress", progressRoutes);
app.use("/api/puzzle", puzzleRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/sea", seaRoutes); // Open-Meteo Marine API

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
