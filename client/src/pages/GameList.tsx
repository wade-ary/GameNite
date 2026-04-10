import { type ErrorMsg } from "@gamenite/shared";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import GameSummaryView from "../components/GameSummaryView.tsx";
import useGameList from "../hooks/useGameList.ts";
import useAuth from "../hooks/useAuth.ts";
import { joinGameByInviteCode } from "../services/gameService.ts";
import { Gamepad2 } from "lucide-react";
import "./GameList.css";
import NewGameModal from "../components/NewGameModal.tsx";

type Tab = "all" | "friends" | "private";
type JoinByCodeResponse = { gameId: string } | ErrorMsg;

export default function GameList() {
  const gameList = useGameList();
  const auth = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("all");
  const [showNewGame, setShowNewGame] = useState(false);
  const [privateCode, setPrivateCode] = useState("");
  const [privateError, setPrivateError] = useState<string | null>(null);
  const [privateLoading, setPrivateLoading] = useState(false);

  // `useGameList` already excludes games the signed-in user is not allowed to see.
  // We keep invite-only rooms grouped under the Private tab while the All/Friends
  // tabs stay focused on lobby-discoverable games.
  const privateGames =
    "message" in gameList ? [] : gameList.filter((g) => g.visibility === "INVITE_ONLY");

  const filtered =
    "message" in gameList
      ? gameList
      : tab === "friends"
        ? gameList.filter((g) => g.visibility === "FRIENDS_ONLY")
        : tab === "private"
          ? privateGames
          : gameList.filter((g) => g.visibility !== "INVITE_ONLY");

  const handleJoinPrivate = async () => {
    const code = privateCode.trim();
    setPrivateError(null);
    if (!code) {
      setPrivateError("Enter the game code from the host.");
      return;
    }

    setPrivateLoading(true);
    try {
      const res = await (
        joinGameByInviteCode as (
          authArg: typeof auth,
          inviteCode: string,
        ) => Promise<JoinByCodeResponse>
      )(auth, code);
      if ("error" in res) {
        setPrivateError(res.error);
        return;
      }
      navigate(`/game/${res.gameId}?invite=${encodeURIComponent(code)}`);
    } finally {
      setPrivateLoading(false);
    }
  };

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
            <button
              className={`tab ${tab === "private" ? "tab--active" : ""}`}
              onClick={() => setTab("private")}
            >
              Private
            </button>
          </div>
          <button className="primary narrow" onClick={() => setShowNewGame(true)}>
            Create New Game
          </button>
        </div>
        <>
          {tab === "private" ? (
            <div className="privateTabContent">
              <div className="privateJoinCard">
                <p className="privateJoinIntro">
                  Private games stay out of the public lobby. Paste the code the host shared to open
                  a new room, or jump back into one you already created or joined below.
                </p>
                <div className="privateJoinForm">
                  <input
                    type="text"
                    value={privateCode}
                    onChange={(e) => setPrivateCode(e.target.value)}
                    placeholder="Game code"
                    aria-label="Private game code"
                    className="privateJoinInput"
                    disabled={privateLoading}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void handleJoinPrivate();
                    }}
                  />
                  <button
                    type="button"
                    className="primary narrow"
                    disabled={privateLoading}
                    onClick={() => void handleJoinPrivate()}
                  >
                    {privateLoading ? "…" : "Join game"}
                  </button>
                </div>
                {privateError && <p className="error-message">{privateError}</p>}
              </div>
              {privateGames.length === 0 ? (
                <div>No private games yet...</div>
              ) : (
                <div className="gameCardGrid">
                  {privateGames.map((game) => (
                    <GameSummaryView {...game} key={game.gameId.toString()} />
                  ))}
                </div>
              )}
            </div>
          ) : "message" in filtered ? (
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
