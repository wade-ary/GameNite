import { useState } from "react";
import useThreadList from "../hooks/useThreadList.ts";
import ThreadSummaryView from "../components/ThreadSummaryView.tsx";
import { useNavigate } from "react-router-dom";
import useGameList from "../hooks/useGameList.ts";
import GameSummaryView from "../components/GameSummaryView.tsx";
import { Gamepad2, MessageSquare } from "lucide-react";
import NewGameModal from "../components/NewGameModal.tsx";

export default function Home() {
  const threadList = useThreadList(4);
  const gameList = useGameList(4);
  const navigate = useNavigate();
  const [showNewGame, setShowNewGame] = useState(false);

  return (
    <div className="content" style={{ gap: "2.5rem" }}>
      <div className="spacedSection">
        <div className="sectionTitle">
          <h2 className="iconHeading">
            <Gamepad2 size={20} strokeWidth={2.5} />
            Recent games
          </h2>
          <button className="primary narrow" onClick={() => setShowNewGame(true)}>
            Create New Game
          </button>
        </div>
        {"message" in gameList ? (
          <div>{gameList.message}</div>
        ) : gameList.length === 0 ? (
          <div>No games found...</div>
        ) : (
          <div id="gameList" className="gameCardGrid">
            {gameList.map((game) => (
              <GameSummaryView {...game} key={game.gameId.toString()} />
            ))}
          </div>
        )}
      </div>
      <div className="spacedSection">
        <div className="sectionTitle">
          <h2 className="iconHeading">
            <MessageSquare size={20} strokeWidth={2.5} />
            Forum posts
          </h2>
          <button className="primary narrow" onClick={() => navigate("/forum/post/new")}>
            Create New Post
          </button>
        </div>
        {"message" in threadList ? (
          <div>{threadList.message}</div>
        ) : (
          <div id="threadList" role="list" className="threadList">
            {threadList.map((thread) => (
              <ThreadSummaryView {...thread} key={thread.threadId.toString()} />
            ))}
          </div>
        )}
      </div>
      {showNewGame && <NewGameModal onClose={() => setShowNewGame(false)} />}
    </div>
  );
}
