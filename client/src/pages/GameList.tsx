import { useNavigate } from "react-router-dom";
import GameSummaryView from "../components/GameSummaryView.tsx";
import useGameList from "../hooks/useGameList.ts";
import { Gamepad2 } from "lucide-react";

export default function GameList() {
  const gameList = useGameList();
  const navigate = useNavigate();

  return (
    <div className="content">
      <div className="spacedSection">
        <div className="sectionTitle">
          <h2 className="iconHeading">
            <Gamepad2 size={20} strokeWidth={2.5} />
            All games
          </h2>
          <button className="primary narrow" onClick={() => navigate("/game/new")}>
            Create New Game
          </button>
        </div>
        <>
          {"message" in gameList ? (
            gameList.message
          ) : (
            <div className="dottedList">
              {gameList.map((game) => (
                <GameSummaryView {...game} key={game.gameId.toString()} />
              ))}
            </div>
          )}
        </>
      </div>
    </div>
  );
}
