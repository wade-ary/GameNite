import {
  type GameInfo,
  type GameKey,
  type GuessState,
  type PushYourLuckChatEnd,
  type PushYourLuckState,
  type TaggedGameView,
  type NimState,
  type VisibilityType,
} from "@gamenite/shared";
import { randomUUID } from "node:crypto";
import { createChat } from "./chat.service.ts";
import { populateSafeUserInfo } from "./user.service.ts";
import { type GameServicer } from "../games/gameServiceManager.ts";
import { nimGameService } from "../games/nim/nim.ts";
import { guessGameService } from "../games/guess/guess.ts";
import {
  computePushYourLuckOutcome,
  computePushYourLuckTimeoutOutcome,
  pushYourLuckGameService,
} from "../games/pushYourLuck/pushYourLuck.ts";
import { type GameViewUpdates, type UserWithId } from "../types.ts";
import { GameRepo } from "../repository.ts";
import { areFriends } from "./friend.service.ts";
import { createTransaction, getBalance } from "./currency.service.ts";
import { stopGameTimer } from "./gameTimer.service.ts";

/**
 * Builds the structured chat payload when Push Your Luck ends (winner line or no-winner).
 */
async function buildPushYourLuckChatEnd(
  state: PushYourLuckState,
  playerUserIds: string[],
): Promise<PushYourLuckChatEnd> {
  const o = state.endedByTimeout
    ? computePushYourLuckTimeoutOutcome(state)
    : computePushYourLuckOutcome(state);
  if (o.kind === "noWinners") {
    return { kind: "noWinners" };
  }
  const winner = await populateSafeUserInfo(playerUserIds[o.winnerIndex]);
  return {
    kind: "winner",
    winnerUsername: winner.username,
    winnerDisplay: winner.display,
  };
}

/**
 * The service interface for individual games
 */
export const gameServices: { [key in GameKey]: GameServicer } = {
  nim: nimGameService,
  guess: guessGameService,
  pushYourLuck: pushYourLuckGameService,
};

/** Returned when the Push Your Luck round timer expires and the game is finalized. */
export interface PushYourLuckTimerExpiryResult {
  views: GameViewUpdates;
  chatId: string;
  pushYourLuckChatEnd: PushYourLuckChatEnd;
  moveLogUser: UserWithId;
}

/**
 * Credits the wager pool to the winner(s) once when a wagered game is finished.
 * Idempotent: guarded by `wagerSettled` on the game record.
 */
export async function settleWageredGame(gameId: string) {
 * Settle wagers for a completed wagered game by crediting the winner(s).
 *
 * Safe to call multiple times — the `wagerSettled` flag on the game record
 * prevents double-payouts. Returns immediately if the game has no wager,
 * is not finished, or was already settled.
 *
 * Payout rules per game type:
 * - **Nim**: winner receives `2 × wagerAmount` (winner-takes-all, 2-player)
 * - **Guess**: winner receives `2 × wagerAmount` (2-player only; multi-player has no settlement)
 * - **Push Your Luck**: winner receives `numPlayers × wagerAmount` (all-in pool)
 *
 * In all cases the loser's funds were already debited by a RESERVE transaction
 * when they joined/created, so only a WIN credit is written here.
 *
 * @param gameId - ID of the game to settle
 */
async function settleWageredGame(gameId: string) {
  const game = await GameRepo.find(gameId);
  if (!game) return;

  const wagerAmount = game.wagerAmount ?? 0;
  if (wagerAmount <= 0) return;
  if (!game.done) return;
  if (!game.state) return;
  if (game.wagerSettled) return;

  const payout = async (winnerIndex: number | null, amount: number) => {
    if (winnerIndex === null) return;
    const winnerUserId = game.players[winnerIndex];
    await createTransaction(winnerUserId, gameId, "WIN", amount);
  };

  if (game.type === "pushYourLuck") {
    // Sole winner takes the pool; ties or no winner skip payout.
    const state = game.state as PushYourLuckState;
    const outcome = state.endedByTimeout
      ? computePushYourLuckTimeoutOutcome(state)
      : computePushYourLuckOutcome(state);
    if (outcome.kind === "winner") {
      await payout(outcome.winnerIndex, game.players.length * wagerAmount);
    }
  } else if (game.type === "nim") {
    const state = game.state as NimState;
    // In this codebase, `nextPlayer` is the winner when `remaining === 0`.
    const winnerIndex = state.nextPlayer;
    await payout(winnerIndex, 2 * wagerAmount);
  } else if (game.type === "guess") {
    // Winner is the player with the closest last guess. Only settle for 2-player wagered matches.
    if (game.players.length === 2) {
      const state = game.state as GuessState;
      const secret = state.secret;
      const distances = state.guesses.map((guessesForPlayer) => {
        const last = guessesForPlayer[guessesForPlayer.length - 1];
        return last === undefined ? Number.POSITIVE_INFINITY : Math.abs(last - secret);
      });
      const min = Math.min(...distances);
      const winners = Number.isFinite(min)
        ? distances.map((d, idx) => (d === min ? idx : null)).filter((x): x is number => x !== null)
        : [];
      const uniqueWinner = winners.length === 1 ? winners[0] : null;
      await payout(uniqueWinner, 2 * wagerAmount);
    }
  }

  game.wagerSettled = true;
  await GameRepo.set(gameId, game);
}

/**
 * Ends Push Your Luck when the round timer hits zero.
 * Returns null if the game is missing, already done, or not Push Your Luck.
 */
export async function applyPushYourLuckTimerExpiry(
  gameId: string,
): Promise<PushYourLuckTimerExpiryResult | null> {
  const game = await GameRepo.find(gameId);
  if (!game || game.done || game.type !== "pushYourLuck" || !game.state) return null;

  const state = game.state as PushYourLuckState;
  if (state.endedByTimeout) return null;
  if (state.locked.every(Boolean)) return null;

  const newState: PushYourLuckState = {
    ...state,
    locked: state.locked.map(() => true),
    endedByTimeout: true,
  };

  game.state = newState;
  game.done = true;
  await GameRepo.set(gameId, game);

  await settleWageredGame(gameId);

  stopGameTimer(gameId);

  const updates: GameViewUpdates = {
    watchers: gameServices.pushYourLuck.view(newState, -1),
    players: game.players.map((userId, index) => ({
      userId,
      view: gameServices.pushYourLuck.view(newState, index),
    })),
  };

  const chatEnd = await buildPushYourLuckChatEnd(newState, game.players);
  const host = await populateSafeUserInfo(game.createdBy);
  return {
    views: updates,
    chatId: game.chat,
    pushYourLuckChatEnd: chatEnd,
    moveLogUser: { userId: game.createdBy, username: host.username },
  };
}

/**
 * Expand a stored game
 *
 * @param gameId - Valid game id
 * @returns the expanded game info object
 */
async function populateGameInfo(gameId: string): Promise<GameInfo> {
  const game = await GameRepo.get(gameId);
  return {
    gameId,
    createdBy: await populateSafeUserInfo(game.createdBy),
    chat: game.chat,
    createdAt: new Date(game.createdAt),
    players: await Promise.all(game.players.map(populateSafeUserInfo)),
    type: game.type,
    visibility: game.visibility,
    status: game.done ? "done" : !game.state ? "waiting" : "active",
    minPlayers: gameServices[game.type].minPlayers,
    onlyCreatorCanStart: gameServices[game.type].onlyCreatorCanStart,
    wagerAmount: game.wagerAmount,
  };
}

/**
 * Create and store a new game
 *
 * @param user - Initial player in the game's waiting room
 * @param type - Game key
 * @param visibility - Lobby/join access rule for the new room
 * @param createdAt - Creation time for this game
 * @returns the new game's info object
 */
export async function createGame(
  user: UserWithId,
  type: GameKey,
  visibility: VisibilityType,
  createdAt: Date,
  wagerAmount?: number,
): Promise<GameInfo> {
  // Validate balance for wagered games
  if (wagerAmount && wagerAmount > 0) {
    const balance = await getBalance(user.userId);
    if (balance < wagerAmount) {
      throw new Error("Insufficient balance to create wagered game");
    }
  }

  const chat = await createChat(createdAt);
  // Only invite-only rooms need a secret join token. Public and friends-only
  // rooms rely on lobby visibility plus the join checks in `joinGame`.
  const inviteCode = visibility === "INVITE_ONLY" ? randomUUID().toString() : undefined;
  const gameId = await GameRepo.add({
    type,
    visibility,
    done: false,
    chat: chat.chatId,
    createdAt: createdAt.toISOString(),
    createdBy: user.userId,
    players: [user.userId],
    inviteCode,
    wagerAmount,
  });

  // Reserve funds for the creator
  if (wagerAmount && wagerAmount > 0) {
    await createTransaction(user.userId, gameId, "RESERVE", wagerAmount);
  }

  return populateGameInfo(gameId);
}

/**
 * Retrieves a single game from the database. If you expect the id to be valid, use `forceGameById`.
 *
 * @param gameId - Ostensible game id
 * @returns the game's info object, or null
 */
export async function getGameById(gameId: string): Promise<GameInfo | null> {
  const game = await GameRepo.find(gameId);
  if (!game) return null;
  return populateGameInfo(gameId);
}

/**
 * Adds a user to a game that hasn't started yet. If the resulting game object has the maximum
 * allowed number of players, it is the responsibility of the caller to start the game.
 *
 * @param gameId - Ostensible game id
 * @param user - Authenticated user
 * @returns the game's info object, with the `user` listed among the players
 * @throws if the game id is not valid, if the game has started, or if the game cannot accept more
 * players
 */
export async function joinGame(
  gameId: string,
  user: UserWithId,
  inviteCode?: string,
): Promise<GameInfo> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error(`user ${user.username} joining invalid game`);
  if (game.state) {
    throw new Error(`user ${user.username} joining game that started`);
  }
  if (game.done) {
    throw new Error(`user ${user.username} joining game that is done`);
  }
  if (game.players.some((userId) => userId === user.userId)) {
    throw new Error(`user ${user.username} joining game they are in already`);
  }
  if (game.players.length === gameServices[game.type].maxPlayers) {
    throw new Error("Game full");
  }
  // The host is always allowed into their own room. Everyone else must satisfy
  // the access rule encoded by the room's visibility setting.
  if (game.createdBy !== user.userId) {
    if (game.visibility === "FRIENDS_ONLY") {
      if (!(await areFriends(game.createdBy, user.userId))) {
        throw new Error("403 Forbidden: You are not permitted to join this game");
      }
    }
    if (game.visibility === "INVITE_ONLY") {
      if (!inviteCode || inviteCode !== game.inviteCode) {
        throw new Error("403 Forbidden: You are not permitted to join this game");
      }
    }
  }

  // Validate balance for wagered games
  if (game.wagerAmount && game.wagerAmount > 0) {
    const balance = await getBalance(user.userId);
    if (balance < game.wagerAmount) {
      throw new Error("Insufficient balance to join wagered game");
    }
  }

  game.players = [...game.players, user.userId];
  await GameRepo.set(gameId, game);

  // Reserve funds for the joiner
  if (game.wagerAmount && game.wagerAmount > 0) {
    await createTransaction(user.userId, gameId, "RESERVE", game.wagerAmount);
  }

  return populateGameInfo(gameId);
}

/**
 * Initializes a game that hasn't started yet
 *
 * @param gameId - Ostensible game id
 * @param user - Authenticated user
 * @returns the necessary views for everyone watching the game
 * @throws if the game id is not valid, if the game already started, or if the game lacks enough
 * players to start
 */
export async function startGame(gameId: string, user: UserWithId): Promise<GameViewUpdates> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error(`user ${user.username} starting invalid game`);
  if (game.state) {
    throw new Error(`user ${user.username} starting game that started`);
  }

  const key: GameKey = game.type;

  if (game.players.length < gameServices[key].minPlayers) {
    throw new Error(`user ${user.username} starting underpopulated game`);
  }
  if (gameServices[key].onlyCreatorCanStart && user.userId !== game.createdBy) {
    throw new Error(`user ${user.username} is not permitted to start this game`);
  }
  if (!game.players.some((userId) => userId === user.userId)) {
    throw new Error(`user ${user.username} starting game they're not in`);
  }
  const { state, views } = gameServices[key].create(game.players);

  game.state = state;
  await GameRepo.set(gameId, game);

  return Promise.resolve(views);
}

/**
 * Get a list of games visible to a given user:
 * - PUBLIC games are always shown
 * - FRIENDS_ONLY games are shown only to the host and their friends
 * - INVITE_ONLY games are never shown in the lobby
 *
 * @param userId - The requesting user's id
 * @returns a list of visible game summaries, ordered reverse chronologically
 */
export async function getGames(userId: string): Promise<GameInfo[]> {
  const keys = await GameRepo.getAllKeys();

  // This server-side filter is authoritative for the lobby. The client can group
  // or relabel these results, but hidden games should never be exposed there.
  const visibleKeys = (
    await Promise.all(
      keys.map(async (gameId) => {
        const game = await GameRepo.get(gameId);
        if (game.visibility === "PUBLIC") return gameId;
        if (game.visibility === "INVITE_ONLY") return null;
        // FRIENDS_ONLY: visible to host and their friends
        if (game.createdBy === userId) return gameId;
        return (await areFriends(game.createdBy, userId)) ? gameId : null;
      }),
    )
  ).filter((k): k is string => k !== null);

  const unsorted = await Promise.all(visibleKeys.map(populateGameInfo));
  return unsorted.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/**
 * Retrieves the invite code for an invite-only game, only for the host.
 *
 * @param gameId - Valid game id
 * @param user - Authenticated user
 * @returns the invite code
 */
export async function getInviteCode(gameId: string, user: UserWithId): Promise<string> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error("Game not found");
  if (game.createdBy !== user.userId) throw new Error("Not authorized to view invite");
  if (game.visibility !== "INVITE_ONLY") throw new Error("Game is not invite-only");
  // Preserve the same code across refreshes so an invite the host already shared
  // stays valid unless the room itself changes.
  if (!game.inviteCode) {
    game.inviteCode = randomUUID().toString();
    await GameRepo.set(gameId, game);
  }
  return game.inviteCode;
}

/**
 * Looks up a waiting invite-only game by its invite code (case-insensitive).
 * Finished games are excluded so old codes do not resolve.
 */
export async function findGameIdByInviteCode(inviteCode: string): Promise<string | null> {
  const needle = inviteCode.trim().toLowerCase();
  if (!needle) return null;

  const keys = await GameRepo.getAllKeys();
  for (const gameId of keys) {
    const game = await GameRepo.get(gameId);
    if (game.visibility !== "INVITE_ONLY" || game.done) continue;
    const code = game.inviteCode;
    if (!code) continue;
    if (code.toLowerCase() === needle) return gameId;
  }
  return null;
}

/**
 * Represents the result of a game update, including view updates and the
 * move description suffix (the display name is prepended by the caller).
 */
export interface GameUpdateResult {
  views: GameViewUpdates;
  /** Machine-oriented description of the move (not always sent to chat). */
  moveDescription: string;
  /** When null, no move-log line is written to chat (unless `pushYourLuckChatEnd` is set). */
  chatLogMessage: string | null;
  /** Populated when a Push Your Luck game just ended (structured chat line). */
  pushYourLuckChatEnd?: PushYourLuckChatEnd;
  chatId: string;
}

/**
 * Updates a game state and returns the necessary view updates
 *
 * @param gameId - Ostensible game id
 * @param user - Authenticated user
 * @param move - Unsanitized game move
 * @returns the view updates and move description to send to players and watchers
 * @throws if the game id or move is not valid
 */
export async function updateGame(
  gameId: string,
  user: UserWithId,
  move: unknown,
): Promise<GameUpdateResult> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error(`user ${user.username} acted on an invalid game`);
  if (!game.state) {
    throw new Error(`user ${user.username} made a move in game of that hadn't started`);
  }
  const playerIndex = game.players.findIndex((userId) => userId === user.userId);
  if (playerIndex < 0) {
    throw new Error(`user ${user.username} made a move in a game they weren't playing`);
  }
  const result = gameServices[game.type].update(game.state, move, playerIndex, game.players);
  if (!result) throw new Error(`user ${user.username} made an invalid move in ${game.type}`);

  game.state = result.state;
  game.done = game.done || result.done;
  await GameRepo.set(gameId, game);

  await settleWageredGame(gameId);

  if (game.done) {
    stopGameTimer(gameId);
  }

  let chatLogMessage = result.chatLogMessage;
  let pushYourLuckChatEnd: PushYourLuckChatEnd | undefined;

  if (game.type === "pushYourLuck" && result.done) {
    pushYourLuckChatEnd = await buildPushYourLuckChatEnd(
      result.state as PushYourLuckState,
      game.players,
    );
    chatLogMessage = "";
  }

  return {
    views: result.views,
    moveDescription: result.moveDescription,
    chatLogMessage,
    pushYourLuckChatEnd,
    chatId: game.chat,
  };
}

/**
 * View a game as a specific user
 * @param gameId - Ostensible game id
 * @param user - Authenticated user
 * @returns A boolean for whether that user is a player, the player's view, and the list of players
 */
export async function viewGame(gameId: string, user: UserWithId) {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error(`user ${user.username} viewed an invalid game id`);
  const playerIndex = game.players.findIndex((userId) => userId === user.userId);
  let view: TaggedGameView | null = null;
  if (game.state) {
    view = gameServices[game.type].view(game.state, playerIndex);
  }
  return {
    isPlayer: playerIndex >= 0,
    view,
    players: await Promise.all(game.players.map(populateSafeUserInfo)),
  };
}

/**
 * Result returned by forfeitGame for the controller to broadcast.
 */
export interface ForfeitResult {
  views: GameViewUpdates;
  chatId: string;
  leavingUserId: string;
}

/**
 * Forfeit a game because a player left or disconnected.
 * Marks the game as done, settles wagers (winner = remaining player(s)),
 * and stops any active timer.
 *
 * @param gameId - valid game id
 * @param leavingUserId - the user who left/disconnected
 * @returns forfeit result for broadcasting, or null if the game cannot be forfeited
 */
export async function forfeitGame(
  gameId: string,
  leavingUserId: string,
): Promise<ForfeitResult | null> {
  const game = await GameRepo.find(gameId);
  if (!game) return null;
  if (!game.state || game.done) return null;

  // Verify the leaving user is actually a player
  const leavingIndex = game.players.indexOf(leavingUserId);
  if (leavingIndex < 0) return null;

  // Mark the game as done
  game.done = true;

  // Settle wager: remaining players split the pool
  const wagerAmount = game.wagerAmount ?? 0;
  if (wagerAmount > 0 && !game.wagerSettled) {
    const remainingPlayers = game.players.filter((id) => id !== leavingUserId);
    const totalPool = game.players.length * wagerAmount;
    const perWinner = Math.floor(totalPool / remainingPlayers.length);
    for (const winnerId of remainingPlayers) {
      await createTransaction(winnerId, gameId, "WIN", perWinner);
    }
    game.wagerSettled = true;
  }

  await GameRepo.set(gameId, game);
  stopGameTimer(gameId);

  // Build final views for all players
  const views: GameViewUpdates = {
    watchers: gameServices[game.type].view(game.state, -1),
    players: game.players.map((userId, index) => ({
      userId,
      view: gameServices[game.type].view(game.state, index),
    })),
  };

  return { views, chatId: game.chat, leavingUserId };
}

/**
 * Result returned by leaveWaitingGame for the controller to broadcast.
 */
export interface LeaveWaitingResult {
  /** Updated player list after the player left. Empty if the game was cancelled. */
  players: string[];
  /** User IDs whose balance was refunded (for balanceUpdated broadcasts). */
  refundedUserIds: string[];
  /** True if the game was cancelled because the creator left. */
  cancelled: boolean;
}

/**
 * Remove a player from a game that hasn't started yet.
 * If the player is the creator, the entire game is cancelled and all
 * players are refunded.
 *
 * @param gameId - valid game id
 * @param userId - the user leaving
 * @returns leave result for broadcasting, or null if the game cannot be left
 */
export async function leaveWaitingGame(
  gameId: string,
  userId: string,
): Promise<LeaveWaitingResult | null> {
  const game = await GameRepo.find(gameId);
  if (!game) return null;
  if (game.state || game.done) return null; // Game already started or finished

  const playerIndex = game.players.indexOf(userId);
  if (playerIndex < 0) return null;

  const wagerAmount = game.wagerAmount ?? 0;
  const refundedUserIds: string[] = [];

  if (userId === game.createdBy) {
    // Creator leaving → cancel the game, refund everyone
    if (wagerAmount > 0) {
      for (const playerId of game.players) {
        await createTransaction(playerId, gameId, "RELEASE", wagerAmount);
        refundedUserIds.push(playerId);
      }
    }
    game.done = true;
    game.players = [];
    await GameRepo.set(gameId, game);
    return { players: [], refundedUserIds, cancelled: true };
  }

  // Non-creator leaving → remove them and refund their wager
  game.players = game.players.filter((id) => id !== userId);
  if (wagerAmount > 0) {
    await createTransaction(userId, gameId, "RELEASE", wagerAmount);
    refundedUserIds.push(userId);
  }
  await GameRepo.set(gameId, game);

  return { players: game.players, refundedUserIds, cancelled: false };
}
