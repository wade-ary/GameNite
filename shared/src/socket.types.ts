import {
  type ChatInfo,
  type ChatMoveLogPayload,
  type ChatNewMessagePayload,
  type ChatUserJoinedPayload,
  type ChatUserLeftPayload,
} from "./chat.types.ts";
import { type NewMessagePayload } from "./message.types.ts";
import { type WithAuth } from "./auth.types.ts";
import {
  type GameJoinPayload,
  type GameMakeMovePayload,
  type GamePlayInfo,
  type GameTimerUpdate,
  type TaggedGameView,
} from "./game.types.ts";
import { type SafeUserInfo } from "./user.types.ts";

/**
 * The Socket.io interface for client to server communication
 */
export interface ClientToServerEvents {
  chatJoin: (payload: WithAuth<string>) => void;
  chatLeave: (payload: WithAuth<string>) => void;
  chatSendMessage: (payload: WithAuth<NewMessagePayload>) => void;
  gameJoinAsPlayer: (payload: WithAuth<GameJoinPayload>) => void;
  gameMakeMove: (payload: WithAuth<GameMakeMovePayload>) => void;
  gameLeave: (payload: WithAuth<string>) => void;
  gameStart: (payload: WithAuth<string>) => void;
  gameKickPlayer: (payload: WithAuth<{ gameId: string; targetUsername: string }>) => void;
  gameWatch: (payload: WithAuth<string>) => void;
  /**
   * Subscribe this socket to the user's "balance updates" room.
   * The payload's `payload` is intentionally empty; auth is the source of identity.
   */
  userSubscribe: (payload: WithAuth<Record<string, never>>) => void;
}

/**
 * The Socket.io interface for server to client information
 */
export interface ServerToClientEvents {
  chatJoined: (payload: ChatInfo) => void;
  chatMoveLog: (payload: ChatMoveLogPayload) => void;
  chatNewMessage: (payload: ChatNewMessagePayload) => void;
  chatUserJoined: (payload: ChatUserJoinedPayload) => void;
  chatUserLeft: (payload: ChatUserLeftPayload) => void;
  gameJoinError: (payload: { error: string }) => void;
  gamePlayersUpdated: (payload: SafeUserInfo[]) => void;
  gameStateUpdated: (payload: TaggedGameView & { forPlayer: boolean }) => void;
  gameTimerUpdated: (payload: GameTimerUpdate) => void;
  gameWatched: (payload: GamePlayInfo) => void;
  /** Emitted when a player forfeits (leave or disconnect). */
  gameForfeited: (payload: { gameId: string; forfeitedBy: string }) => void;
  /** Emitted to the kicked player when the host removes them from the lobby. */
  gameKicked: (payload: { gameId: string }) => void;
  /** Emitted whenever a user's balance changes (wager create/join/end settlement). */
  balanceUpdated: (payload: SafeUserInfo) => void;
  /** Emitted when one of the user's friends comes online or goes offline. */
  friendPresenceUpdated: (payload: { username: string; isOnline: boolean }) => void;
  /** Emitted whenever the authenticated user's incoming friend-request count changes. */
  friendRequestsUpdated: (payload: { incomingCount: number }) => void;
}
