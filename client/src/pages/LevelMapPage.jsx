
import { useEffect, useState } from "react";
import { LEVELS } from "../config/levels";
import { getProgress } from "../api/progressService";
import LevelCard from "../components/LevelCard";
import Bubbles from "../components/Bubbles";
import TopNavbar from "../components/TopNavbar";
import { getSeaConditions } from "../api/seaService";
import { isSoundOn, setSoundOn as saveSoundOn } from "../game/soundSettings";

export default function LevelMapPage({ user, onPlay, onLeaderboard, onLogout }) {
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [soundOn, setSoundOn] = useState(isSoundOn);
  const [sea, setSea] = useState(null); 

  
  useEffect(() => {
    getProgress()
      .then(setProgress)
      .catch((err) => setError(err.message));
    getSeaConditions()
      .then(setSea)
      .catch(() => setSea(null)); // no sea info the game just uses normal speed
  }, []);

  const toggleSound = () => {
    saveSoundOn(!soundOn); 
    setSoundOn(!soundOn);
  };

  
  const statusOf = (level) => {
    if (level.id < progress.unlocked) return "completed";
    if (level.id === progress.unlocked) return "active";
    return "locked";
  };

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#14a7c9] font-ui">
      <img src="/assets/levelmap/background.png" alt="" className="fixed inset-0 h-full w-full object-cover" />
      <Bubbles count={12} />

      <div className="relative z-10 mx-auto flex max-w-3xl flex-col gap-6 px-4 py-5">
        {/* Top bar */}
        <TopNavbar
          active="levels"
          playerName={user?.username}
          onLeaderboard={onLeaderboard}
          onLogout={onLogout}
          soundOn={soundOn}
          onToggleSound={toggleSound}
        />

        {/* Title */}
        <div className="text-center">
          <p className="font-game text-sm tracking-[0.3em] text-white [-webkit-text-stroke:1px_#0b1a3a]">YOUR ADVENTURE</p>
          <h1 className="font-game text-4xl text-[#ff8a1f] [-webkit-text-stroke:2px_#3a1300] [paint-order:stroke_fill] drop-shadow-[0_3px_0_rgba(58,19,0,0.4)] sm:text-5xl">
            Choose your ocean
          </h1>
          <p className="mt-1 text-sm font-semibold text-[#0b1a3a]">
            Swim the distance and solve the gate puzzle to unlock the next area.
          </p>
        </div>

        {/* Today's real sea (from the Open-Meteo Marine API) */}
        {sea && <SeaBanner sea={sea} />}

        {/* Level cards */}
        {error && <p role="alert" className="rounded-xl bg-red-100 px-4 py-3 text-center font-semibold text-red-700">{error}</p>}
        {!progress && !error && <p className="text-center font-semibold text-white">Loading your progress…</p>}

        {progress && (
          <div className="flex flex-col gap-4">
            {LEVELS.map((level) => (
              <LevelCard
                key={level.id}
                level={level}
                status={statusOf(level)}
                best={progress.best[level.id]}
                onPlay={(level) => onPlay(level, sea)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function SeaBanner({ sea }) {
  const extra = Math.round((sea.speedFactor - 1) * 100);
  return (
    <section aria-label="Today's sea" className="flex items-center gap-3 rounded-2xl border-2 border-[#4fd6ff] bg-[#0d4a8f]/85 px-4 py-3 text-white shadow-lg">
      <svg viewBox="0 0 24 24" className="h-8 w-8 shrink-0 text-[#7ee8ff]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
      </svg>
      <div className="min-w-0">
        <p className="text-xs font-bold tracking-widest text-[#9fe7ff]">TODAY&apos;S REAL SEA · {sea.place.toUpperCase()}</p>
        <p className="font-extrabold">
          {sea.state} · waves {sea.waveHeight} m
          <span className="font-semibold text-[#cdeeff]">{extra > 0 ? ` · the shark swims ${extra}% faster today` : " · normal speed today"}</span>
        </p>
        <p className="text-[11px] text-[#9fe7ff]">Wave data: Open-Meteo.com</p>
      </div>
    </section>
  );
}
