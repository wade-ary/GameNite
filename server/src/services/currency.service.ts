import type { TransactionType } from "../models.ts";
import { GameRepo, TransactionRepo, UserRepo } from "../repository.ts";
import { getUserByUsername } from "./auth.service.ts";
import { gameNames } from "@gamenite/shared/src/util/consts.ts";
/**
 * Get a user's current balance.
 */
export async function getBalance(userId: string): Promise<number> {
  const user = await UserRepo.get(userId);
  return user.balance ?? 0;
}

/**
 * Record a transaction and update the user's balance/reserved fields accordingly.
 *
 * Transaction types:
 * - RESERVE: take the wager immediately from `balance`
 * - RELEASE: TODO (cancel/draw logic not implemented): refund reserved funds
 * - WIN: credit the winner's payout to `balance`
 * - LOSS: not used in the current wager flow (kept for completeness)
 */
export async function createTransaction(
  userId: string,
  gameId: string,
  type: TransactionType,
  amount: number,
): Promise<void> {
  const user = await UserRepo.get(userId);
  const balance = user.balance ?? 0;

  switch (type) {
    case "RESERVE": {
      if (amount > balance) {
        throw new Error("Insufficient balance to reserve funds");
      }
      user.balance = balance - amount;
      // `reserved`/`available` no longer participate in wager correctness, but we
      // clear it to avoid confusing UI/debugging if older data exists.
      user.reserved = 0;
      break;
    }
    case "RELEASE": {
      user.balance = balance + amount;
      user.reserved = 0;
      break;
    }
    case "WIN": {
      user.balance = balance + amount;
      user.reserved = 0;
      break;
    }
    case "LOSS": {
      user.balance = balance - amount;
      user.reserved = 0;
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
  const userTransactions = allTransactions
    .filter((t) => t.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const uniqueGameIds = [...new Set(userTransactions.map((t) => t.gameId))];
  const games = await Promise.all(uniqueGameIds.map((id) => GameRepo.find(id)));

  const gameMap: Record<string, string> = {};
  games.forEach((g, index) => {
    const id = uniqueGameIds[index];
    if (g) {
      gameMap[id] = gameNames[g.type];
    }
  });

  return userTransactions.map((t) => ({
    ...t,
    gameType: gameMap[t.gameId] || "Unknown Game",
  }));
}

/**
 * Look up a userId from a username string.
 */
export async function resolveUserId(username: string): Promise<string> {
  const auth = await getUserByUsername(username);
  if (!auth) throw new Error(`No user ${username}`);
  return auth.userId;
}
