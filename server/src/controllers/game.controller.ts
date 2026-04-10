import {
  type GameInfo,
  withAuth,
  zGameCreatePayload,
  zGameJoinByInvitePayload,
  zGameJoinPayload,
  zGameMakeMovePayload,
} from "@gamenite/shared";
import { type RestAPI, type GameViewUpdates, type SocketAPI, type GameServer } from "../types.ts";
import {
  applyPushYourLuckTimerExpiry,
  createGame,
  forfeitGame,
  gameServices,
  findGameIdByInviteCode,
  getGameById,
  getInviteCode,
  getGames,
  joinGame,
  leaveWaitingGame,
  startGame,
  updateGame,
  viewGame,
} from "../services/game.service.ts";
import { getGameTimerUpdate, startGameTimerBroadcast } from "../services/gameTimer.service.ts";
import { GameRepo } from "../repository.ts";
import { addMoveLogToChat } from "../services/chat.service.ts";
import { z } from "zod";
import { logSocketError } from "./socket.controller.ts";
import { checkAuth, enforceAuth, getUserByUsername } from "../services/auth.service.ts";
import { populateSafeUserInfo } from "../services/user.service.ts";
import { userBalanceRoom } from "../socketRooms.ts";

/**
 * Handle POST requests to `/api/game/create` by creating a game. The game
 * starts with one player, the user who made the POST request.
 */
export const postCreate: RestAPI<GameInfo> = async (req, res) => {
  const body = withAuth(zGameCreatePayload).safeParse(req.body);
  if (body.error) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    const game = await createGame(
      user,
      body.data.payload.gameKey,
      body.data.payload.visibility,
      new Date(),
      body.data.payload.wagerAmount,
    );
    res.send(game);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create game";
    res.status(400).send({ error: message });
  }
};

/**
 * Create a wagered (or non-wagered) game and emit `balanceUpdated` to the
 * creator's user room after the wager debit happens.
 *
 * REST handlers need access to `io`, so this is a factory.
 */
export const makePostCreate =
  (io: GameServer): RestAPI<GameInfo> =>
  async (req, res) => {
    const body = withAuth(zGameCreatePayload).safeParse(req.body);
    if (body.error) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    try {
      const game = await createGame(
        user,
        body.data.payload.gameKey,
        body.data.payload.visibility,
        new Date(),
        body.data.payload.wagerAmount,
      );

      // Push latest balance into the client's LoginContext.
      io.to(userBalanceRoom(user.userId)).emit("balanceUpdated", game.createdBy);
      res.send(game);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create game";
      res.status(400).send({ error: message });
    }
  };

/**
 * Handle GET requests to `/api/game/:id`. Returns either 404 or a game info
 * object.
 */
export const getById: RestAPI<GameInfo, { id: string }> = async (req, res) => {
  const game = await getGameById(req.params.id);
  if (!game) {
    res.status(404).send({ error: "Game not found" });
    return;
  }

  res.send(game);
};

/**
 * Handle POST requests to `/api/game/list` by returning games visible to the
 * authenticated user, sorted in reverse chronological order by creation.
 */
export const postList: RestAPI<GameInfo[]> = async (req, res) => {
  const body = withAuth(z.object({})).safeParse(req.body);
  if (body.error) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }
  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }
  res.send(await getGames(user.userId));
};

/**
 * Handle POST `/api/game/join-by-code`: map an invite code to a game id for navigation / join.
 */
export const postJoinByInvite: RestAPI<{ gameId: string }> = async (req, res) => {
  const body = withAuth(zGameJoinByInvitePayload).safeParse(req.body);
  if (body.error) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }
  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  const gameId = await findGameIdByInviteCode(body.data.payload.inviteCode);
  if (!gameId) {
    res.status(404).send({ error: "No game found for that code" });
    return;
  }
  res.send({ gameId });
};

/**
 * Handle POST requests to `/api/game/:id/invite` by returning the invite code
 * for the game to its host.
 */
export const postInvite: RestAPI<{ inviteCode: string }, { id: string }> = async (req, res) => {
  const body = withAuth(z.object({})).safeParse(req.body);
  if (body.error) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    const inviteCode = await getInviteCode(req.params.id, user);
    res.send({ inviteCode });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to get invite code";
    res.status(403).send({ error: message });
  }
};

/**
 * Each active game player gets a dedicated room that sends messages
 * to just their socket connections. This function derives that room name from
 * the game id and the username.
 *
 * @param gameId - the game id, also the 'base' room name
 * @param userId - user id (not username!)
 * @returns a room name unique to that game id and user
 */
function userRoom(gameId: string, user: string) {
  return `${gameId}-${user}`;
}

/**
 * Handle the socket request sent by a user when they load to a game page. The
 * server's job is to respond with full information about the game's current
 * players and the appropriate view of the game's state. The server also needs
 * to register the user for future updates about the game's state.
 */
export const socketWatch: SocketAPI = (socket) => async (body) => {
  try {
    const { auth, payload: gameId } = withAuth(z.string()).parse(body);
    const user = await enforceAuth(auth);
    const { isPlayer, view, players } = await viewGame(gameId, user);
    const roomsToJoin = isPlayer ? [gameId, userRoom(gameId, user.userId)] : [gameId];
    await socket.join(roomsToJoin);
    socket.emit("gameWatched", { gameId, view, players });
    const timerUpdate = getGameTimerUpdate(gameId);
    if (timerUpdate) {
      socket.emit("gameTimerUpdated", timerUpdate);
    }
  } catch (err) {
    logSocketError(socket, err);
  }
};

/**
 * Broadcast view updates to appropriate users
 */
function sendViewUpdates(io: GameServer, gameId: string, updates: GameViewUpdates) {
  io.to(gameId).emit("gameStateUpdated", { ...updates.watchers, forPlayer: false });
  for (const { userId, view } of updates.players) {
    io.to(userRoom(gameId, userId)).emit("gameStateUpdated", { ...view, forPlayer: true });
  }
}

/**
 * Handle the socket request sent by a user when they try to join a game.
 */
export const socketJoinAsPlayer: SocketAPI = (socket, io) => async (body) => {
  try {
    const { auth, payload } = withAuth(zGameJoinPayload).parse(body);
    const user = await enforceAuth(auth);
    const game = await joinGame(payload.gameId, user, payload.inviteCode);

    // Let everyone know the user joined (`io` instead of `socket` includes
    // the joiner)
    io.to(payload.gameId).emit("gamePlayersUpdated", game.players);

    // Update the joiner's displayed balance after the wager debit.
    io.to(userBalanceRoom(user.userId)).emit(
      "balanceUpdated",
      await populateSafeUserInfo(user.userId),
    );

    // This socket should receive user-specific updates for this game, if it
    // isn't already
    if (!socket.rooms.has(userRoom(payload.gameId, user.userId))) {
      await socket.join(userRoom(payload.gameId, user.userId));
    }

    // If the game is full, it starts automatically (unless only the host may start)
    const svc = gameServices[game.type];
    if (
      svc.maxPlayers !== null &&
      game.players.length === svc.maxPlayers &&
      !svc.onlyCreatorCanStart
    ) {
      sendViewUpdates(io, payload.gameId, await startGame(payload.gameId, user));
    }
  } catch (err) {
    if (err instanceof Error) {
      socket.emit("gameJoinError", { error: err.message });
    }
    logSocketError(socket, err);
  }
};

/**
 * Handle a request to start the game.
 */
export const socketStart: SocketAPI = (socket, io) => async (body) => {
  try {
    const { auth, payload: gameId } = withAuth(z.string()).parse(body);
    const user = await enforceAuth(auth);
    sendViewUpdates(io, gameId, await startGame(gameId, user));
    const game = await GameRepo.find(gameId);
    // Push Your Luck: 60s round clock; expiry locks all seats and scores the round server-side.
    if (game?.type === "pushYourLuck" && game.state && !game.done) {
      startGameTimerBroadcast(io, {
        gameId,
        durationMs: 60_000,
        warningMs: 10_000,
        onExpired: () => {
          void (async () => {
            const result = await applyPushYourLuckTimerExpiry(gameId);
            if (!result) return;
            sendViewUpdates(io, gameId, result.views);

            const updatedGame = await GameRepo.find(gameId);
            if (updatedGame?.wagerAmount && updatedGame.wagerSettled) {
              for (const playerUserId of updatedGame.players) {
                io.to(userBalanceRoom(playerUserId)).emit(
                  "balanceUpdated",
                  await populateSafeUserInfo(playerUserId),
                );
              }
            }

            const moveLogPayload = await addMoveLogToChat(
              result.chatId,
              "",
              result.moveLogUser,
              new Date(),
              result.pushYourLuckChatEnd,
            );
            io.to(result.chatId).emit("chatMoveLog", moveLogPayload);
          })();
        },
      });
    }
  } catch (err) {
    logSocketError(socket, err);
  }
};

/**
 * Handle a request to make a move in a game. After updating the game state,
 * this handler also generates a human-readable move description and broadcasts
 * it as a move log entry in the game's chat.
 */
export const socketMakeMove: SocketAPI = (socket, io) => async (body) => {
  try {
    const {
      auth,
      payload: { gameId, move },
    } = withAuth(zGameMakeMovePayload).parse(body);
    const user = await enforceAuth(auth);
    const { views, chatLogMessage, pushYourLuckChatEnd, chatId } = await updateGame(
      gameId,
      user,
      move,
    );
    sendViewUpdates(io, gameId, views);

    // If the game just finished and it was wagered, balances were updated.
    // Emit the new balances for all players so the header can update live.
    const updatedGame = await GameRepo.find(gameId);
    if (updatedGame?.wagerAmount && updatedGame.wagerSettled) {
      for (const playerUserId of updatedGame.players) {
        io.to(userBalanceRoom(playerUserId)).emit(
          "balanceUpdated",
          await populateSafeUserInfo(playerUserId),
        );
      }
    }

    if (chatLogMessage !== null || pushYourLuckChatEnd !== undefined) {
      const now = new Date();
      const moveLogPayload = await addMoveLogToChat(
        chatId,
        chatLogMessage ?? "",
        user,
        now,
        pushYourLuckChatEnd,
      );
      io.to(chatId).emit("chatMoveLog", moveLogPayload);
    }
  } catch (err) {
    logSocketError(socket, err);
  }
};

/**
 * Handle a request to leave a game. If the game hasn't started, the player is
 * removed and their wager refunded. If the game is active, the player forfeits
 * and the remaining player(s) win the wager.
 */
export const socketLeaveGame: SocketAPI = (socket, io) => async (body) => {
  try {
    const { auth, payload: gameId } = withAuth(z.string()).parse(body);
    const user = await enforceAuth(auth);

    // Try waiting-room leave first
    const waitingResult = await leaveWaitingGame(gameId, user.userId);

    if (waitingResult) {
      if (waitingResult.cancelled) {
        // Game cancelled — notify everyone
        io.to(gameId).emit("gamePlayersUpdated", []);
        io.to(gameId).emit("gameForfeited", {
          gameId,
          forfeitedBy: user.username,
        });
      } else {
        const updatedPlayers = await Promise.all(waitingResult.players.map(populateSafeUserInfo));
        io.to(gameId).emit("gamePlayersUpdated", updatedPlayers);
      }
      // Push balance updates for refunded players
      for (const refundedId of waitingResult.refundedUserIds) {
        io.to(userBalanceRoom(refundedId)).emit(
          "balanceUpdated",
          await populateSafeUserInfo(refundedId),
        );
      }
      return;
    }

    // Otherwise try active-game forfeit
    const forfeitResult = await forfeitGame(gameId, user.userId);
    if (!forfeitResult) return;

    sendViewUpdates(io, gameId, forfeitResult.views);
    io.to(gameId).emit("gameForfeited", {
      gameId,
      forfeitedBy: user.username,
    });

    // Push balance updates for all players in the game
    const game = await GameRepo.find(gameId);
    if (game?.wagerSettled) {
      for (const playerUserId of game.players) {
        io.to(userBalanceRoom(playerUserId)).emit(
          "balanceUpdated",
          await populateSafeUserInfo(playerUserId),
        );
      }
    }

    // Log the forfeit to chat
    const now = new Date();
    const moveLogPayload = await addMoveLogToChat(
      forfeitResult.chatId,
      " left the game. Game forfeited",
      user,
      now,
    );
    io.to(forfeitResult.chatId).emit("chatMoveLog", moveLogPayload);
  } catch (err) {
    logSocketError(socket, err);
  }
};

/**
 * Handle a host request to remove another player from the waiting room.
 * Validates the sender is the host, then reuses leaveWaitingGame for removal
 * and wager refund logic.
 */
export const socketKickPlayer: SocketAPI = (socket, io) => async (body) => {
  try {
    const { auth, payload } = withAuth(
      z.object({ gameId: z.string(), targetUsername: z.string() }),
    ).parse(body);
    const sender = await enforceAuth(auth);

    const game = await GameRepo.find(payload.gameId);
    if (!game) throw new Error("Game not found");
    if (sender.userId !== game.createdBy) throw new Error("Only the host can remove players");
    if (game.state || game.done) throw new Error("Game is not in the waiting state");

    const targetUser = await getUserByUsername(payload.targetUsername);
    if (!targetUser) throw new Error(`User ${payload.targetUsername} not found`);
    if (!game.players.includes(targetUser.userId))
      throw new Error(`${payload.targetUsername} is not in this game`);
    if (targetUser.userId === game.createdBy) throw new Error("Cannot remove the host");

    const result = await leaveWaitingGame(payload.gameId, targetUser.userId);
    if (!result) return;

    const updatedPlayers = await Promise.all(result.players.map(populateSafeUserInfo));
    io.to(payload.gameId).emit("gamePlayersUpdated", updatedPlayers);

    io.to(userRoom(payload.gameId, targetUser.userId)).emit("gameKicked", {
      gameId: payload.gameId,
    });

    for (const refundedId of result.refundedUserIds) {
      io.to(userBalanceRoom(refundedId)).emit(
        "balanceUpdated",
        await populateSafeUserInfo(refundedId),
      );
    }
  } catch (err) {
    logSocketError(socket, err);
  }
};
