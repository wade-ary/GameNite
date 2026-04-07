import { useState } from "react";
import { useNavigate } from "react-router-dom";
import GameSummaryView from "../components/GameSummaryView.tsx";
import useGameList from "../hooks/useGameList.ts";
import { Gamepad2 } from "lucide-react";
import "./GameList.css";

type Tab = "all" | "friends";

export default function GameList() {
  const gameList = useGameList();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("all");

  // `useGameList` already excludes games the signed-in user is not allowed to see.
  // This tab UI only narrows that authorized list into a friends-only subset.
  const filtered =
    "message" in gameList
      ? gameList
      : tab === "friends"
        ? gameList.filter((g) => g.visibility === "FRIENDS_ONLY")
        : gameList;

  return (
    <div className="content">
      <div className="spacedSection">
        <div className="sectionTitle">
          <h2 className="iconHeading">
            <Gamepad2 size={20} strokeWidth={2.5} />
            Games
          </h2>
        </div>
        <div className="gameTabsRow">
          <div className="gameTabs">
            <button
              className={`gameTab ${tab === "all" ? "gameTab--active" : ""}`}
              onClick={() => setTab("all")}
            >
              All games
            </button>
            <button
              className={`gameTab ${tab === "friends" ? "gameTab--active" : ""}`}
              onClick={() => setTab("friends")}
            >
              Friends only
            </button>
          </div>
          <button className="primary narrow" onClick={() => navigate("/game/new")}>
            Create New Game
          </button>
        </div>
        <>
          {"message" in filtered ? (
            filtered.message
          ) : filtered.length === 0 ? (
            <div>No games found...</div>
          ) : (
            <div className="gameCardGrid">
              {filtered.map((game) => (
                <GameSummaryView {...game} key={game.gameId.toString()} />
              ))}
            </div>
          )}
        </>
      </div>
    </div>
  );
}
