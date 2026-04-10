/**
 * The four ledger event types in the wager system:
 * - `RESERVE` — funds debited from the player's balance when they create or join a wagered game
 * - `RELEASE` — funds returned when a player leaves the waiting room or the creator cancels the game
 * - `WIN`     — payout credited to the winner(s) after a wagered game ends or a player forfeits
 * - `LOSS`    — recorded when funds were debited from the loser's balance (currently unused in the
 *               active settlement flow; RESERVE handles the upfront debit instead)
 */
export type TransactionType = "RESERVE" | "RELEASE" | "WIN" | "LOSS";

/**
 * A single entry in a user's wager ledger. Each transaction corresponds to
 * one balance-changing event in a wagered game's lifecycle.
 */
export interface TransactionInfo {
  /** Unique identifier for this transaction record. */
  transactionId: string;
  /** The user whose balance was affected. */
  userId: string;
  /** The game this transaction is associated with. */
  gameId: string;
  /** The kind of balance change that occurred. */
  type: TransactionType;
  /**
   * The coin amount involved in the transaction.
   * Always a positive integer — the `type` field determines whether it is a
   * credit or a debit.
   */
  amount: number;
  /** When the transaction was recorded. */
  createdAt: Date;
}
