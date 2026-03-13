import type { TransactionType } from "../models.ts";
import { TransactionRepo, UserRepo } from "../repository.ts";
import { getUserByUsername } from "./auth.service.ts";

/**
 * Get a user's available balance (balance - reserved).
 */
export async function getAvailableBalance(userId: string): Promise<number> {
  const user = await UserRepo.get(userId);
  return (user.balance ?? 0) - (user.reserved ?? 0);
}

/**
 * Record a transaction and update the user's balance/reserved fields accordingly.
 *
 * Transaction types:
 * - RESERVE: locks funds for a wager (reserved += amount)
 * - RELEASE: unlocks reserved funds, e.g. on cancel/draw (reserved -= amount)
 * - WIN: player wins — reserved decreases, balance increases by winnings (reserved -= amount, balance += amount)
 * - LOSS: player loses — reserved decreases, balance decreases (reserved -= amount, balance -= amount)
 */
export async function createTransaction(
  userId: string,
  gameId: string,
  type: TransactionType,
  amount: number,
): Promise<void> {
  const user = await UserRepo.get(userId);
  const balance = user.balance ?? 0;
  const reserved = user.reserved ?? 0;

  switch (type) {
    case "RESERVE": {
      const available = balance - reserved;
      if (amount > available) {
        throw new Error("Insufficient balance to reserve funds");
      }
      user.reserved = reserved + amount;
      break;
    }
    case "RELEASE": {
      user.reserved = reserved - amount;
      break;
    }
    case "WIN": {
      user.reserved = reserved - amount;
      user.balance = balance + amount;
      break;
    }
    case "LOSS": {
      user.reserved = reserved - amount;
      user.balance = balance - amount;
      break;
    }
  }

  await UserRepo.set(userId, user);
  await TransactionRepo.add({
    userId,
    gameId,
    type,
    amount,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Get all transactions for a user.
 */
export async function getTransactionsByUser(userId: string) {
  const allKeys = await TransactionRepo.getAllKeys();
  const allTransactions = await Promise.all(
    allKeys.map(async (key) => {
      const record = await TransactionRepo.get(key);
      return { transactionId: key, ...record };
    }),
  );
  return allTransactions
    .filter((t) => t.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Look up a userId from a username string.
 */
export async function resolveUserId(username: string): Promise<string> {
  const auth = await getUserByUsername(username);
  if (!auth) throw new Error(`No user ${username}`);
  return auth.userId;
}
