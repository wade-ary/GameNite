import { useEffect, useState } from "react";
import useAuth from "./useAuth.ts";
import type { GamePlayInfo, GameTimerUpdate, SafeUserInfo, TaggedGameView } from "@gamenite/shared";
import useLoginContext from "./useLoginContext.ts";

/**
 * Custom hook to manage socket connection for a game
 * @throws if outside a LoginContext
 * @returns an object containing:
 * - `hasWatched`: Boolean that goes from false to true once the server has
 *   acknowledged the socket connection request
 * - `players`: The current list of game players.
 * - `userPlayerIndex`: The index of the current user in the `players` array,
 *   or null if the user is not a player
 * - `view`: The current game view for this user
 * - `joinGame`: Joins the game (if not started)
 * - `startGame`: Start the game (once joined)
 */
export default function useSocketsForGame(gameId: string, initialPlayers: SafeUserInfo[]) {
  const { user, socket } = useLoginContext();
  const auth = useAuth();
  const [view, setView] = useState<null | TaggedGameView>(null);
  const [hasWatched, setHasWatched] = useState<boolean>(false);
  const [players, setPlayers] = useState<SafeUserInfo[]>(initialPlayers);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [forfeitedBy, setForfeitedBy] = useState<string | null>(null);
  const [kickedFromGame, setKickedFromGame] = useState<boolean>(false);
  const [timeRemainingMs, setTimeRemainingMs] = useState<number | null>(null);
  const [timerWarning, setTimerWarning] = useState<boolean>(false);
  const [timerEnded, setTimerEnded] = useState<boolean>(false);
  const userPlayerIndex = players.findIndex(({ username }) => username === user.username);

  useEffect(() => {
    const handleWatched = (game: GamePlayInfo) => {
      if (game.gameId !== gameId) return;
      socket.off("gameWatched", handleWatched);
      setHasWatched(true);
      setPlayers(game.players);
      setView(game.view);
    };

    const handlePlayersUpdated = (newPlayers: SafeUserInfo[]) => {
      setPlayers(newPlayers);
    };

    const handleStateUpdated = (view: TaggedGameView & { forPlayer: boolean }) => {
      if (!view) return;
      if (userPlayerIndex >= 0 && !view.forPlayer) return;
      setView(view);
    };

    /**
     * Translate raw server error strings into user-friendly messages.
     * The wager-specific case maps the server's exact error message
     * ("Insufficient balance to join wagered game") to a coin-themed UI string
     * so the player understands why the join was rejected.
     */
    const handleJoinError = ({ error }: { error: string }) => {
      let friendlyError: string;
      if (error.startsWith("403 Forbidden")) {
        friendlyError =
          "You are not allowed to join this game. It may be friends-only or require an invite code.";
      } else if (error === "Insufficient balance to join wagered game") {
        friendlyError = "You don't have enough coins to join this wagered game.";
      } else {
        friendlyError = "Unable to join game. Please try again.";
      }
      setJoinError(friendlyError);
    };

    const handleTimerUpdated = (update: GameTimerUpdate) => {
      if (update.gameId !== gameId) return;
      setTimeRemainingMs(update.timeRemainingMs);
      setTimerWarning(update.warning);
      setTimerEnded(update.ended);
    };

    socket.on("gameWatched", handleWatched);
    socket.on("gamePlayersUpdated", handlePlayersUpdated);
    socket.on("gameStateUpdated", handleStateUpdated);
    socket.on("gameTimerUpdated", handleTimerUpdated);
    socket.on("gameJoinError", handleJoinError);

    const handleForfeited = (payload: { gameId: string; forfeitedBy: string }) => {
      if (payload.gameId === gameId) {
        setForfeitedBy(payload.forfeitedBy);
      }
    };
    socket.on("gameForfeited", handleForfeited);

    const handleKicked = (payload: { gameId: string }) => {
      if (payload.gameId === gameId) setKickedFromGame(true);
    };
    socket.on("gameKicked", handleKicked);

    socket.emit("gameWatch", { auth, payload: gameId });

    return () => {
      socket.off("gameWatched", handleWatched);
      socket.off("gamePlayersUpdated", handlePlayersUpdated);
      socket.off("gameStateUpdated", handleStateUpdated);
      socket.off("gameTimerUpdated", handleTimerUpdated);
      socket.off("gameJoinError", handleJoinError);
      socket.off("gameForfeited", handleForfeited);
      socket.off("gameKicked", handleKicked);
    };
  }, [gameId, socket, userPlayerIndex, auth]);

  function joinGame(inviteCode?: string) {
    setJoinError(null);
    socket.emit("gameJoinAsPlayer", { auth, payload: { gameId, inviteCode } });
  }

  function startGame() {
    socket.emit("gameStart", { auth, payload: gameId });
  }

  function leaveGame() {
    socket.emit("gameLeave", { auth, payload: gameId });
  }

  function kickPlayer(targetUsername: string) {
    socket.emit("gameKickPlayer", { auth, payload: { gameId, targetUsername } });
  }

  return {
    hasWatched,
    players,
    userPlayerIndex,
    view,
    joinError,
    forfeitedBy,
    kickedFromGame,
    timeRemainingMs,
    timerWarning,
    timerEnded,
    joinGame,
    startGame,
    leaveGame,
    kickPlayer,
  };
}
