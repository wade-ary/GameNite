/* eslint no-console: "off" */

import express, { Router } from "express";
import { Server } from "socket.io";
import { z } from "zod";
import * as http from "node:http";
import * as chat from "./controllers/chat.controller.ts";
import * as game from "./controllers/game.controller.ts";
import * as friend from "./controllers/friend.controller.ts";
import * as user from "./controllers/user.controller.ts";
import * as thread from "./controllers/thread.controller.ts";
import * as currency from "./controllers/currency.controller.ts";
import { type GameServer } from "./types.ts";
import { forfeitGame } from "./services/game.service.ts";
import { markUserOffline } from "./services/presence.service.ts";
import { populateSafeUserInfo } from "./services/user.service.ts";
import { userBalanceRoom } from "./socketRooms.ts";
import { GameRepo } from "./repository.ts";

export const app = express();
export const httpServer = http.createServer(app);
const io: GameServer = new Server(httpServer);

app.use(express.json());

app.use(
  "/api",
  Router()
    .use(
      "/game",
      express
        .Router() //
        .post("/create", game.makePostCreate(io))
        .post("/list", game.postList)
        .post("/join-by-code", game.postJoinByInvite)
        .get("/:id", game.getById)
        .post("/:id/invite", game.postInvite),
    )
    .use(
      "/thread",
      express
        .Router() //
        .post("/create", thread.postCreate)
        .get("/list", thread.getList)
        .get("/:id", thread.getById)
        .post("/:id/comment", thread.postByIdComment),
    )
    .use(
      "/user",
      Router() // Any concrete routes here should be disallowed as usernames
        .post("/list", user.postList)
        .post("/login", user.postLogin)
        .post("/signup", user.postSignup)
        .post("/:username", user.postByUsername)
        .get("/:username", user.getByUsername),
    )
    .use(
      "/friends",
      Router()
        .post("/request", friend.makePostRequest(io))
        .post("/:requestId/accept", friend.makePostAccept(io))
        .post("/:requestId/reject", friend.makePostReject(io))
        .delete("/:friendId", friend.deleteFriend)
        .get("/request", friend.getRequests)
        .get("/", friend.getFriends),
    )
    .use("/currency", Router().get("/", currency.getTransactions)),
);

/**
 * Tracks which game each socket is actively playing in.
 * Key: socketId, Value: { userId, gameId }
 */
const activeGameSessions = new Map<string, { userId: string; gameId: string }>();

/**
 * Pending forfeit timers for disconnected players.
 * Key: `${gameId}-${userId}`, Value: timer handle
 */
const pendingForfeits = new Map<string, NodeJS.Timeout>();

const GRACE_PERIOD_MS = 60_000; // 60 seconds

io.on("connection", (socket) => {
  const socketId = socket.id;
  console.log(`CONN [${socketId}] connected`);

  socket.on("disconnect", () => {
    console.log(`CONN [${socketId}] disconnected`);

    const presence = markUserOffline(socketId);
    if (presence?.becameOffline) {
      void user.notifyFriendsOfPresenceChange(io, presence.userId, false);
    }

    const session = activeGameSessions.get(socketId);
    activeGameSessions.delete(socketId);

    if (!session) return;

    const { userId, gameId } = session;
    const forfeitKey = `${gameId}-${userId}`;

    // Don't start a new timer if one is already pending
    if (pendingForfeits.has(forfeitKey)) return;

    console.log(`GRACE [${socketId}] starting ${GRACE_PERIOD_MS}ms grace period for ${forfeitKey}`);

    const timer = setTimeout(() => {
      pendingForfeits.delete(forfeitKey);
      console.log(`GRACE [${forfeitKey}] grace period expired — forfeiting`);

      void (async () => {
        try {
          const result = await forfeitGame(gameId, userId);
          if (!result) return;

          // Broadcast forfeit
          const leavingUser = await populateSafeUserInfo(userId);
          io.to(gameId).emit("gameForfeited", {
            gameId,
            forfeitedBy: leavingUser.username,
          });

          // Broadcast final game views
          io.to(gameId).emit("gameStateUpdated", {
            ...result.views.watchers,
            forPlayer: false,
          });
          for (const { userId: pId, view } of result.views.players) {
            io.to(`${gameId}-${pId}`).emit("gameStateUpdated", {
              ...view,
              forPlayer: true,
            });
          }

          // Push balance updates
          const game = await GameRepo.find(gameId);
          if (game?.wagerSettled) {
            for (const playerUserId of game.players) {
              io.to(userBalanceRoom(playerUserId)).emit(
                "balanceUpdated",
                await populateSafeUserInfo(playerUserId),
              );
            }
          }
        } catch (err) {
          console.error(`GRACE [${forfeitKey}] forfeit failed:`, err);
        }
      })();
    }, GRACE_PERIOD_MS);

    pendingForfeits.set(forfeitKey, timer);
  });

  socket.on("chatJoin", chat.socketJoin(socket, io));
  socket.on("chatLeave", chat.socketLeave(socket, io));
  socket.on("chatSendMessage", chat.socketSendMessage(socket, io));

  socket.on("gameJoinAsPlayer", (...args) => {
    // Track the session when a player joins a game
    const handler = game.socketJoinAsPlayer(socket, io);
    void (async () => {
      await handler(...args);
      // After handler runs, try to extract the userId and gameId
      try {
        const zPayload = z.object({
          auth: z.object({ username: z.string(), password: z.string() }),
          payload: z.object({ gameId: z.string() }),
        });
        const parsed = zPayload.safeParse(args[0]);
        if (parsed.success) {
          const { enforceAuth } = await import("./services/auth.service.ts");
          const user = await enforceAuth(parsed.data.auth);
          activeGameSessions.set(socketId, {
            userId: user.userId,
            gameId: parsed.data.payload.gameId,
          });

          // Cancel any pending forfeit for this user+game (reconnection)
          const forfeitKey = `${parsed.data.payload.gameId}-${user.userId}`;
          const pendingTimer = pendingForfeits.get(forfeitKey);
          if (pendingTimer) {
            clearTimeout(pendingTimer);
            pendingForfeits.delete(forfeitKey);
            console.log(`GRACE [${forfeitKey}] reconnected — cancelled forfeit timer`);
          }
        }
      } catch {
        // Session tracking is best-effort
      }
    })();
  });

  socket.on("gameLeave", (...args) => {
    // Clean up session tracking when player explicitly leaves
    const handler = game.socketLeaveGame(socket, io);
    void (async () => {
      activeGameSessions.delete(socketId);
      await handler(...args);
    })();
  });

  socket.on("gameMakeMove", game.socketMakeMove(socket, io));
  socket.on("gameStart", game.socketStart(socket, io));
  socket.on("gameKickPlayer", game.socketKickPlayer(socket, io));

  socket.on("gameWatch", (...args) => {
    const handler = game.socketWatch(socket, io);
    void (async () => {
      await handler(...args);
      // Track session for players watching their own game
      try {
        const zPayload = z.object({
          auth: z.object({ username: z.string(), password: z.string() }),
          payload: z.string(),
        });
        const parsed = zPayload.safeParse(args[0]);
        if (parsed.success) {
          const { enforceAuth } = await import("./services/auth.service.ts");
          const user = await enforceAuth(parsed.data.auth);
          const gameId = parsed.data.payload;

          // Check if this user is actually a player in the game
          const gameRecord = await GameRepo.find(gameId);
          if (gameRecord && gameRecord.players.includes(user.userId)) {
            activeGameSessions.set(socketId, { userId: user.userId, gameId });

            // Cancel any pending forfeit (reconnection)
            const forfeitKey = `${gameId}-${user.userId}`;
            const pendingTimer = pendingForfeits.get(forfeitKey);
            if (pendingTimer) {
              clearTimeout(pendingTimer);
              pendingForfeits.delete(forfeitKey);
              console.log(`GRACE [${forfeitKey}] reconnected via watch — cancelled forfeit timer`);
            }
          }
        }
      } catch {
        // Session tracking is best-effort
      }
    })();
  });

  socket.on("userSubscribe", user.socketSubscribe(socket, io));

  socket.onAny((name, payload) => {
    const zPayload = z.object({ auth: z.object({ username: z.string() }), payload: z.any() });
    const checked = zPayload.safeParse(payload);

    if (checked.error) {
      console.log(`RECV error: ${checked.error.message}`);
    } else {
      console.log(
        `RECV [${socketId}] got ${name}${checked.data.auth.username} ${JSON.stringify(checked.data.payload)}`,
      );
    }
  });
  socket.onAnyOutgoing((name) => {
    console.log(`SEND [${socketId}] gets ${name}`);
  });
});
