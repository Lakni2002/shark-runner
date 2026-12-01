
const MARINE_API_URL = process.env.MARINE_API_URL || "https://marine-api.open-meteo.com/v1/marine";
const SPOT = {
  name: process.env.SEA_PLACE || "Galle, Sri Lanka",
  latitude: Number(process.env.SEA_LAT || 5.95), 
  longitude: Number(process.env.SEA_LON || 80.2),
};
const TIMEOUT_MS = 8000; 
const CACHE_MS = 30 * 60 * 1000; // waves change slowly

let cached = null; // { data, savedAt }

// { place, waveHeight (metres), time }
export async function fetchWaves() {
  if (cached && Date.now() - cached.savedAt < CACHE_MS) return cached.data;

  
  const url = `${MARINE_API_URL}?latitude=${SPOT.latitude}&longitude=${SPOT.longitude}&current=wave_height`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Marine API replied with status ${res.status}`);
  const json = await res.json(); // { current: { time: "2026-12-01T10:00", wave_height: 1.24 }, ... }

  
  const waveHeight = Number(json?.current?.wave_height);
  if (json?.current?.wave_height == null || !Number.isFinite(waveHeight) || waveHeight < 0) {
    throw new Error("Unexpected reply from the Marine API");
  }

  const data = { place: SPOT.name, waveHeight, time: json.current.time ?? null };
  cached = { data, savedAt: Date.now() };
  return data;
}
