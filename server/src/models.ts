import type { GameKey, PushYourLuckChatEnd, VisibilityType } from "@gamenite/shared";

/**
 * Record identifiers used to look up keys in a database. This type
 * abbreviation is intended to suggest that the key should be a randomly
 * generated unique ID.
 */
export type RecordId = string;

/**
 * Actual JavaScript Date objects can't necessarily be stored in a database;
 * this type indicates that the string should be the result of taking a Date
 * object and turning it to a string with the Date.toISOString() method.
 */
export type DateISO = string;

/**
 * Represents a user's authorization record in the database.
 * - `user`: the user ID of the corresponding User model
 * - `password`: the password for this user
 */
export interface AuthRecord {
  userId: RecordId; // References User models
  password: string;
}

/**
 * Represents a chat document in the database.
 * - `messages`: the ordered list of messages in the chat
 * - `moveLog`: the ordered list of move log entries for this chat
 * - `createdAt`: when the chat was created
 */
export interface ChatRecord {
  messages: RecordId[]; // References Message models
  moveLog: MoveLogEntry[];
  createdAt: DateISO;
}

/**
 * Represents a game move log entry stored in a chat.
 * - `moveDescription`: human-readable description of the move
 * - `userId`: the user who made the move
 * - `createdAt`: when the move was made
 */
export interface MoveLogEntry {
  moveDescription: string;
  userId: RecordId;
  createdAt: DateISO;
  /** Present for Push Your Luck game-over chat lines. */
  pushYourLuckChatEnd?: PushYourLuckChatEnd;
}

/**
 * Represents a comment in the database.
 * - `text`: comment contents
 * - `createdBy`: username of the commenter
 * - `createdAt`: when the comment was made
 * - `editedAt`: when the comment was last modified
 */
export interface CommentRecord {
  text: string;
  createdBy: RecordId; // References User records
  createdAt: DateISO;
  editedAt?: DateISO;
}

/**
 * Represents a game document in the database.
 * - `type`: picks which game this is
 * - `state`: absent if the game hasn't started, or the id for the game's state
 * - `chat`: id for the game's chat
 * - `players`: active players for the game
 * - `createdAt`: when the game was created
 * - `createdBy`: username of the person who created the game
 */
export interface GameRecord {
  type: GameKey;
  visibility: VisibilityType;
  state?: unknown;
  done: boolean;
  chat: RecordId; // References Chat records
  players: RecordId[]; // References User records
  createdAt: DateISO;
  createdBy: RecordId; // References User records
  inviteCode?: string;
  /**
   * The per-player coin stake for this game. Absent (or 0) for non-wagered games.
   * Debited from each player's balance via a RESERVE transaction when they
   * create or join; credited to the winner(s) via a WIN transaction at game end.
   */
  wagerAmount?: number;
  /**
   * Set to `true` after `settleWageredGame` runs so that subsequent calls
   * (e.g., a redundant socket event or a retry) cannot issue double payouts.
   */
  wagerSettled?: boolean;
}

/**
 * Represents a message in the database.
 * - `text`: message contents
 * - `createdBy`: username of message sender
 * - `createdAt`: when the message was sent
 */
export interface MessageRecord {
  text: string;
  createdBy: RecordId; // References User records
  createdAt: DateISO;
}

/**
 * Represents a forum post as it's stored in the database.
 * - `title`: post title
 * - `text`: post contents
 * - `createdAt`: when the thread was posted
 * - `createdBy`: username of OP
 * - `comments`: replies to the post
 */
export interface ThreadRecord {
  title: string;
  text: string;
  createdAt: DateISO;
  createdBy: RecordId; // References User records
  comments: RecordId[]; // References Comment records
}

/**
 * Represents a user document in the database.
 * - `username`: references Auth records
 * - `display`: A display name
 * - `createdAt`: when this user registered.
 * - `balance`: spendable coin balance; debited by RESERVE, credited by WIN/RELEASE
 * - `reserved`: legacy field, kept at 0 — wager correctness is handled entirely
 *   by the transaction log and `balance`; do not use `reserved` for game logic
 */
export interface UserRecord {
  username: string; // References Auth records
  display: string;
  createdAt: DateISO;
  balance: number;
  reserved: number;
}

export type FriendRequestStatus = "PENDING" | "ACCEPTED" | "DECLINED";

export interface FriendRequestRecord {
  senderId: RecordId;
  receiverId: RecordId;
  status: FriendRequestStatus;
  createdAt: DateISO;
}

export interface FriendRecord {
  user1Id: RecordId;
  user2Id: RecordId;
  createdAt: DateISO;
}

export type TransactionType = "RESERVE" | "RELEASE" | "WIN" | "LOSS";

/**
 * Persisted record for a single wager ledger event.
 * See `shared/src/currency.types.ts` for the full type documentation.
 * `amount` is always positive; the direction (credit vs. debit) is implied by `type`.
 */
export interface TransactionRecord {
  userId: RecordId;
  gameId: RecordId;
  type: TransactionType;
  amount: number;
  createdAt: DateISO;
}
