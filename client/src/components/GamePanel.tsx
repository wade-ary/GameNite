import "./GamePanel.css";
import type { GameInfo, SafeUserInfo } from "@gamenite/shared";
import { gameNames, visibilityLabels } from "@gamenite/shared/src/util/consts.ts";
import useLoginContext from "../hooks/useLoginContext.ts";
import useAuth from "../hooks/useAuth.ts";
import GameDispatch from "../games/GameDispatch.tsx";
import useSocketsForGame from "../hooks/useSocketsForGame.ts";
import useTimeSince from "../hooks/useTimeSince.ts";
import UserLink from "./UserLink.tsx";
import { useEffect, useState } from "react";
import { getInviteCode } from "../services/gameService.ts";
import ConfirmationModal from "./ConfirmationModal.tsx";
import WagerConfirmationModal from "./WagerConfirmationModal.tsx";
import WagerResultModal from "./WagerResultModal.tsx";
import HowToPlayModal from "./HowToPlayModal.tsx";
import { LogOut } from "lucide-react";

/** The result of evaluating the finished game state from the current player's perspective. */
type WagerOutcome = {
  outcome: "win" | "loss" | "draw";
  /**
   * Net coin change for the player:
   * - win:  `(playerCount - 1) × wagerAmount`
   * - loss: `-wagerAmount`
   * - draw or non-wagered: `0`
   */
  amountDelta: number;
};

/**
 * Derive the current player's wager outcome from the live game view.
 *
 * Returns `null` while the game is still in progress or the current user is
 * not a player. Each game type has its own win condition:
 * - **Nim**: winner is `view.view.nextPlayer` when `remaining === 0`
 * - **Guess**: player closest to the secret wins; ties are draws
 * - **Push Your Luck**: determined by `view.view.outcome`
 *
 * `amountDelta` is always 0 for non-wagered games.
 *
 * @param view - Latest game view from the socket
 * @param userPlayerIndex - Index of the current user in the players array, or -1 if spectator
 * @param playerCount - Total number of players in the game
 * @param wagerAmount - Per-player wager (undefined or 0 means non-wagered)
 */
function resolveWagerOutcome(
  view: ReturnType<typeof useSocketsForGame>["view"],
  userPlayerIndex: number,
  playerCount: number,
  wagerAmount?: number,
): WagerOutcome | null {
  if (!view || userPlayerIndex < 0) {
    return null;
  }

  let outcome: WagerOutcome["outcome"] | null = null;

  if (view.type === "nim") {
    if (view.view.remaining > 0) return null;
    outcome = view.view.nextPlayer === userPlayerIndex ? "win" : "loss";
  } else if (view.type === "guess") {
    if (!view.view.finished) return null;

    const distances = view.view.allGuesses.map((playerGuesses) => {
      const lastGuess = playerGuesses[playerGuesses.length - 1];
      return lastGuess.distance;
    });
    const bestDistance = Math.min(...distances);
    const winners = distances
      .map((distance, index) => ({ distance, index }))
      .filter(({ distance }) => distance === bestDistance);

    if (winners.length !== 1) {
      outcome = "draw";
    } else {
      outcome = winners[0].index === userPlayerIndex ? "win" : "loss";
    }
  } else if (view.type === "pushYourLuck") {
    if (!view.view.finished || !view.view.outcome) return null;
    if (view.view.outcome.kind === "noWinners") {
      outcome = "loss";
    } else {
      outcome = view.view.outcome.winnerIndex === userPlayerIndex ? "win" : "loss";
    }
  }

  if (!outcome) {
    return null;
  }

  const effectiveWager = wagerAmount && wagerAmount > 0 ? wagerAmount : 0;
  const amountDelta =
    effectiveWager === 0
      ? 0
      : outcome === "win"
        ? (playerCount - 1) * effectiveWager
        : -effectiveWager;
  return { outcome, amountDelta };
}

/**
 * A game panel allows viewing the status and players of a live game
 */
type GamePanelProps = GameInfo & { inviteCode?: string };

export default function GamePanel({
  gameId,
  type,
  players: initialPlayers,
  createdAt,
  minPlayers,
  visibility,
  createdBy,
  onlyCreatorCanStart = false,
  wagerAmount,
  inviteCode: initialInviteCode,
}: GamePanelProps) {
  const { user } = useLoginContext();
  const auth = useAuth();
  const timeSince = useTimeSince();
  const [inviteCode, setInviteCode] = useState<string>(initialInviteCode ?? "");
  const [inviteStatus, setInviteStatus] = useState<null | string>(null);
  const [showJoinConfirm, setShowJoinConfirm] = useState<boolean>(false);
  const [pendingInviteCode, setPendingInviteCode] = useState<string>("");
  const [dismissedWagerResultKey, setDismissedWagerResultKey] = useState<string | null>(null);
  const [showHowToPlay, setShowHowToPlay] = useState<boolean>(false);
  const [pendingKickPlayer, setPendingKickPlayer] = useState<SafeUserInfo | null>(null);
  const [kickedAlertDismissed, setKickedAlertDismissed] = useState<boolean>(false);
  const isHost = createdBy.username === user.username;

  const {
    view,
    players,
    userPlayerIndex,
    hasWatched,
    joinError,
    forfeitedBy,
    joinGame,
    startGame,
    leaveGame,
    kickPlayer,
    kickedFromGame,
    timeRemainingMs,
    timerWarning,
    timerEnded,
  } = useSocketsForGame(gameId, initialPlayers);

  const isWageredGame = Boolean(wagerAmount && wagerAmount > 0);
  const wagerOutcome = resolveWagerOutcome(view, userPlayerIndex, players.length, wagerAmount);
  const wagerResultKey = wagerOutcome
    ? `${gameId}:${wagerOutcome.outcome}:${wagerOutcome.amountDelta}`
    : null;
  const showWagerResult = Boolean(wagerResultKey && wagerResultKey !== dismissedWagerResultKey);

  const handleJoinClick = () => {
    if (!isWageredGame) {
      joinGame(inviteCode);
      return;
    }
    setPendingInviteCode(inviteCode);
    setShowJoinConfirm(true);
  };

  const handleConfirmJoin = () => {
    setShowJoinConfirm(false);
    joinGame(pendingInviteCode);
    setPendingInviteCode("");
  };

  const handleCancelJoin = () => {
    setShowJoinConfirm(false);
    setPendingInviteCode("");
  };

  const handleCloseWagerResult = () => {
    if (!wagerResultKey) return;
    setDismissedWagerResultKey(wagerResultKey);
  };

  useEffect(() => {
    let ignore = false;
    // Only the host should see or fetch the invite code, and only for rooms that
    // were intentionally created as invite-only.
    if (!isHost || visibility !== "INVITE_ONLY") return;
    (async () => {
      const res = await getInviteCode(auth, gameId);
      if (ignore || "error" in res) {
        if (!ignore && "error" in res) setInviteStatus(res.error);
        return;
      }
      setInviteCode(res.inviteCode);
      setInviteStatus(null);
    })();
    return () => {
      ignore = true;
    };
  }, [gameId, isHost, auth, visibility]);

  return hasWatched ? (
    <div className="gamePanel">
      <div className="gameRoster">
        <div className="rosterHeader">
          <h2>{gameNames[type]}</h2>
          <div className="rosterHeaderActions">
            <button
              className="rosterIconBtn rosterIconBtn--howToPlay"
              onClick={() => setShowHowToPlay(true)}
            >
              How to play
            </button>
            {userPlayerIndex >= 0 && (
              <button
                className="rosterIconBtn rosterIconBtn--leave"
                aria-label="Leave game"
                title="Leave game"
                onClick={leaveGame}
              >
                <LogOut size={16} strokeWidth={2.5} />
              </button>
            )}
          </div>
        </div>
        <div className="smallAndGray">Game room created {timeSince(createdAt)}</div>
        <div className="smallAndGray">Visibility: {visibilityLabels[visibility]}</div>
        <div className="smallAndGray">
          {wagerAmount && wagerAmount > 0
            ? `Wagered game (${wagerAmount} coin${wagerAmount === 1 ? "" : "s"})`
            : "Non-wagered game"}
        </div>
        <div className="dottedList" role="list">
          {players.map((player, index) => (
            <div className="dottedListItem" role="listitem" key={player.username}>
              {player.username === user.username ? (
                `you are player #${index + 1}`
              ) : (
                <span>
                  Player #{index + 1} is <UserLink user={player} />
                  {isHost && !view && (
                    <button
                      className="kickPlayerBtn"
                      aria-label={`Remove ${player.display}`}
                      onClick={() => setPendingKickPlayer(player)}
                    >
                      ✕
                    </button>
                  )}
                </span>
              )}
            </div>
          ))}
        </div>
        {visibility === "INVITE_ONLY" && isHost && (
          <div className="inviteCode">
            <div className="smallAndGray">Invite code</div>
            <div>{inviteCode || inviteStatus || "Loading invite code..."}</div>
          </div>
        )}
        {
          // If the game hasn't started and user hasn't joined, they can join
          userPlayerIndex < 0 && !view && (
            <div className="spacedSection">
              {visibility === "INVITE_ONLY" && (
                // Invite-only rooms are hidden from the lobby, so a guest needs the
                // code supplied by the host before the join request can succeed.
                <label className="inviteField">
                  Invite code
                  <input
                    value={inviteCode}
                    onChange={(event) => setInviteCode(event.target.value)}
                  />
                </label>
              )}
              <button className="primary narrow" onClick={handleJoinClick}>
                Join Game
              </button>
              {joinError && <p className="error-message">{joinError}</p>}
            </div>
          )
        }
        {userPlayerIndex >= 0 &&
          !view &&
          players.length >= minPlayers &&
          onlyCreatorCanStart &&
          !isHost && <p className="smallAndGray">Waiting for the host to start the game.</p>}
        {
          // If the game hasn't started and the user has joined, they can start the game if a minimum number of players are present
          userPlayerIndex >= 0 &&
            !view &&
            players.length >= minPlayers &&
            (!onlyCreatorCanStart || isHost) && (
              <button className="primary narrow" onClick={startGame}>
                Start Game
              </button>
            )
        }
      </div>
      {forfeitedBy && (
        <div
          className="gameFrame content"
          style={{
            background: "#fef3cd",
            color: "#856404",
            padding: "0.75rem",
            borderRadius: "6px",
            marginBottom: "0.5rem",
            fontWeight: 500,
          }}
        >
          {forfeitedBy === user.username
            ? "You forfeited the game."
            : `${forfeitedBy} forfeited — you win!`}
        </div>
      )}
      {view ? (
        <div className="gameFrame">
          <GameDispatch
            gameId={gameId}
            userPlayerIndex={userPlayerIndex}
            players={players}
            view={view}
            pushYourLuckTimer={
              view.type === "pushYourLuck"
                ? { timeRemainingMs, timerWarning, timerEnded }
                : undefined
            }
          />
        </div>
      ) : players.length === 0 ? (
        <div className="gameFrame waiting content">Game cancelled</div>
      ) : kickedFromGame ? (
        <div className="gameFrame waiting content">You were removed from this game</div>
      ) : userPlayerIndex < 0 ? null : (
        <div className="gameFrame waiting content">waiting for game to begin</div>
      )}
      {showJoinConfirm && isWageredGame && (
        <WagerConfirmationModal
          wagerAmount={wagerAmount!}
          onConfirm={handleConfirmJoin}
          onCancel={handleCancelJoin}
        />
      )}
      {showWagerResult && wagerOutcome && (
        <WagerResultModal
          outcome={wagerOutcome.outcome}
          amountDelta={wagerOutcome.amountDelta}
          currentBalance={user.balance}
          onClose={handleCloseWagerResult}
        />
      )}
      {pendingKickPlayer !== null && (
        <ConfirmationModal
          title="Remove player"
          message={`Remove ${pendingKickPlayer.display} from the lobby?`}
          confirmLabel="Remove"
          onConfirm={() => {
            const targetUsername = pendingKickPlayer.username;
            (kickPlayer as (username: string) => void)(targetUsername);
            setPendingKickPlayer(null);
          }}
          onCancel={() => setPendingKickPlayer(null)}
        />
      )}
      {kickedFromGame && !kickedAlertDismissed && (
        <ConfirmationModal
          title="Removed from lobby"
          message="You were removed from this game by the host."
          confirmLabel="OK"
          cancelLabel={null}
          onConfirm={() => setKickedAlertDismissed(true)}
          onCancel={() => setKickedAlertDismissed(true)}
        />
      )}
      {showHowToPlay && <HowToPlayModal gameType={type} onClose={() => setShowHowToPlay(false)} />}
    </div>
  ) : (
    <div></div>
  );
}
