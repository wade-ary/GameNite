import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import {
  createTransaction,
  getBalance,
  getTransactionsByUser,
  resolveUserId,
} from "../../src/services/currency.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";
import { GameRepo, TransactionRepo, UserRepo } from "../../src/repository.ts";

async function userIdFor(username: string): Promise<string> {
  const u = await getUserByUsername(username);
  if (!u) throw new Error(`Missing test user ${username}`);
  return u.userId;
}

// createTransaction is exercised indirectly by game flows in integration tests;
// these tests pin down balance math, error cases, and the transaction log.
describe("getBalance", () => {
  it("should return the stored balance for a valid user", async () => {
    const id = await userIdFor("user0");
    expect(await getBalance(id)).toBe(50);
  });
});

describe("createTransaction", () => {
  it("should debit balance on RESERVE and append a transaction record", async () => {
    const userId = await userIdFor("user0");
    const gameId = randomUUID();

    await createTransaction(userId, gameId, "RESERVE", 12);

    expect(await getBalance(userId)).toBe(38);
    const txs = await getTransactionsByUser(userId);
    expect(txs).toHaveLength(1);
    expect(txs[0]).toMatchObject({
      userId,
      gameId,
      type: "RESERVE",
      amount: 12,
    });
    expect(txs[0].transactionId).toEqual(expect.any(String));
    expect(txs[0].createdAt).toEqual(expect.any(String));
  });

  it("should reject RESERVE when amount exceeds balance", async () => {
    const userId = await userIdFor("user1");
    const gameId = randomUUID();

    await expect(createTransaction(userId, gameId, "RESERVE", 51)).rejects.toThrow(
      "Insufficient balance to reserve funds",
    );
    expect(await getBalance(userId)).toBe(50);
    expect(await TransactionRepo.getAllKeys()).toHaveLength(0);
  });

  it("should allow RESERVE for the full balance", async () => {
    const userId = await userIdFor("user2");
    const gameId = randomUUID();

    await createTransaction(userId, gameId, "RESERVE", 50);
    expect(await getBalance(userId)).toBe(0);
  });

  it("should credit balance on WIN and record the transaction", async () => {
    const userId = await userIdFor("user3");
    const gameId = randomUUID();

    await createTransaction(userId, gameId, "WIN", 25);

    expect(await getBalance(userId)).toBe(75);
    const txs = await getTransactionsByUser(userId);
    expect(txs[0]).toMatchObject({ type: "WIN", amount: 25, gameId });
  });

  it("should credit balance on RELEASE (refund path)", async () => {
    const userId = await userIdFor("user0");
    const gameId = randomUUID();

    await createTransaction(userId, gameId, "RESERVE", 10);
    // Same-millisecond ISO timestamps sort unstably; space these so "newest first" is predictable.
    await delay(5);
    await createTransaction(userId, gameId, "RELEASE", 10);

    expect(await getBalance(userId)).toBe(50);
    const txs = await getTransactionsByUser(userId);
    expect(txs.map((t) => t.type)).toEqual(["RELEASE", "RESERVE"]);
  });

  it("should debit balance on LOSS", async () => {
    const userId = await userIdFor("user1");
    const gameId = randomUUID();

    await createTransaction(userId, gameId, "LOSS", 7);

    expect(await getBalance(userId)).toBe(43);
    const txs = await getTransactionsByUser(userId);
    expect(txs[0]).toMatchObject({ type: "LOSS", amount: 7 });
  });

  it("should clear reserved to 0 on RESERVE even if legacy data set it", async () => {
    const userId = await userIdFor("user2");
    const user = await UserRepo.get(userId);
    user.reserved = 99;
    await UserRepo.set(userId, user);

    await createTransaction(userId, randomUUID(), "RESERVE", 5);

    const after = await UserRepo.get(userId);
    expect(after.reserved).toBe(0);
    expect(after.balance).toBe(45);
  });
});

describe("getTransactionsByUser", () => {
  it("should attach gameType when the game exists", async () => {
    const userId = await userIdFor("user3");
    const gameId = randomUUID();
    await GameRepo.set(gameId, {
      type: "nim",
      visibility: "PUBLIC",
      done: false,
      chat: randomUUID(),
      players: [userId],
      createdAt: new Date().toISOString(),
      createdBy: userId,
    });

    await createTransaction(userId, gameId, "RESERVE", 1);

    const txs = await getTransactionsByUser(userId);
    expect(txs[0].gameType).toBe("Nim");
  });

  it("should use Unknown Game when gameId does not resolve", async () => {
    const userId = await userIdFor("user0");
    const missingGameId = randomUUID();

    await createTransaction(userId, missingGameId, "WIN", 1);

    const txs = await getTransactionsByUser(userId);
    expect(txs[0].gameType).toBe("Unknown Game");
  });

  it("should return newest transactions first", async () => {
    const userId = await userIdFor("user1");
    const g1 = randomUUID();
    const g2 = randomUUID();

    await createTransaction(userId, g1, "RESERVE", 1);
    await delay(5); // see RESERVE/RELEASE test: distinct createdAt values for stable sort
    await createTransaction(userId, g2, "WIN", 2);

    const txs = await getTransactionsByUser(userId);
    expect(txs.map((t) => t.type)).toEqual(["WIN", "RESERVE"]);
  });
});

describe("resolveUserId", () => {
  it("should return the user id for a valid username", async () => {
    const id = await resolveUserId("user2");
    expect(id).toBe(await userIdFor("user2"));
  });

  it("should throw when the username does not exist", async () => {
    await expect(resolveUserId("not_a_real_user_ever")).rejects.toThrow(
      "No user not_a_real_user_ever",
    );
  });
});
