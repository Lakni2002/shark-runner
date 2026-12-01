
import { useState } from "react";
import WelcomePage from "./pages/WelcomePage";
import AuthPage from "./pages/AuthPage";
import LevelMapPage from "./pages/LevelMapPage";
import GamePage from "./pages/GamePage";
import LeaderboardPage from "./pages/LeaderboardPage";
import { LEVELS } from "./config/levels";
import { logout } from "./api/authService";

export default function App() {
  const [page, setPage] = useState("welcome");
  const [user, setUser] = useState(null); // the logged-in player
  const [level, setLevel] = useState(null); // the level being played

  const handleLoggedIn = (loggedInUser) => {
    setUser(loggedInUser);
    setPage("levelmap");
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setPage("welcome");
  };

  
  const handlePlay = (chosenLevel, sea = null) => {
    setLevel({ ...LEVELS.find((l) => l.id === chosenLevel.id), sea }); // full settings from config + the sea
    setPage("game");
  };

  const nextConfig = level && LEVELS.find((l) => l.id === level.id + 1);
  const nextLevel = nextConfig && { ...nextConfig, sea: level.sea }; 

  if (page === "welcome") return <WelcomePage onStart={() => setPage("auth")} />;
  if (page === "auth") return <AuthPage onLoggedIn={handleLoggedIn} />;
  if (page === "levelmap")
    return (
      <LevelMapPage
        user={user}
        onPlay={handlePlay}
        onLeaderboard={() => setPage("leaderboard")}
        onLogout={handleLogout}
      />
    );
  if (page === "game")
    return (
      <GamePage
        user={user}
        key={level.id} // a new level = a fresh game page
        level={level}
        hasNextLevel={Boolean(nextLevel)}
        onNextLevel={() => setLevel(nextLevel)}
        onExit={() => setPage("levelmap")}
      />
    );

  if (page === "leaderboard")
    return <LeaderboardPage user={user} onLevels={() => setPage("levelmap")} onLogout={handleLogout} />;

  return null;
}
