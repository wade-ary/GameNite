import { useState } from "react";
import GameSummaryView from "../components/GameSummaryView.tsx";
import useGameList from "../hooks/useGameList.ts";
import { Gamepad2 } from "lucide-react";
import "./GameList.css";
import NewGameModal from "../components/NewGameModal.tsx";

type Tab = "all" | "friends";

export default function GameList() {
  const gameList = useGameList();
  const [tab, setTab] = useState<Tab>("all");
  const [showNewGame, setShowNewGame] = useState(false);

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
          <div className="tabs">
            <button
              className={`tab ${tab === "all" ? "tab--active" : ""}`}
              onClick={() => setTab("all")}
            >
              All games
            </button>
            <button
              className={`tab ${tab === "friends" ? "tab--active" : ""}`}
              onClick={() => setTab("friends")}
            >
              Friends only
            </button>
          </div>
          <button className="primary narrow" onClick={() => setShowNewGame(true)}>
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
      {showNewGame && <NewGameModal onClose={() => setShowNewGame(false)} />}
    </div>
  );
}
