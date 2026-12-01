
import { Router } from "express";
import requireLogin from "../middleware/requireLogin.js";
import { fetchWaves } from "../services/marineApiClient.js";

const router = Router();

// The game rule for each kind of sea 
const SEA_STATES = [
  { minWave: 2, name: "Rough", speedFactor: 1.2 },
  { minWave: 1, name: "Choppy", speedFactor: 1.1 },
  { minWave: 0, name: "Calm", speedFactor: 1.0 },
];

// GET /api/sea { place, waveHeight, state, speedFactor, time }
router.get("/", requireLogin, async (req, res) => {
  try {
    const waves = await fetchWaves();
    const state = SEA_STATES.find((s) => waves.waveHeight >= s.minWave);
    res.json({
      place: waves.place,
      waveHeight: Math.round(waves.waveHeight * 10) / 10, 
      state: state.name,
      speedFactor: state.speedFactor,
      time: waves.time,
    });
  } catch (err) {
    console.error("Marine API problem:", err.message);
    res.status(502).json({ error: "Sea conditions are not available right now." });
  }
});

export default router;
