import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import type { GuessState, NimState, PushYourLuckState } from "@gamenite/shared";
import {
  createGame,
  joinGame,
  leaveWaitingGame,
  settleWageredGame,
} from "../../src/services/game.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";
import { GameRepo, UserRepo } from "../../src/repository.ts";
import { getBalance, getTransactionsByUser } from "../../src/services/currency.service.ts";

async function getUser(username: string) {
  const user = await getUserByUsername(username);
  if (!user) throw new Error(`Missing test user ${username}`);
  return user;
}

const WAGER = 10;
const START = 50;

// createGame / joinGame / leaveWaitingGame are covered for non-wager paths in
// game.service.spec.ts; these tests focus on RESERVE / RELEASE and settlement.
describe("createGame (wagered lobby)", () => {
  it("should debit the host via RESERVE and expose wagerAmount on GameInfo", async () => {
    const host = await getUser("user0");
    const before = await getBalance(host.userId);

    const game = await createGame(host, "nim", "PUBLIC", new Date("2025-07-01"), WAGER);

    expect(game.wagerAmount).toBe(WAGER);
    expect(await getBalance(host.userId)).toBe(before - WAGER);
    const txs = await getTransactionsByUser(host.userId);
    expect(
      txs.some((t) => t.gameId === game.gameId && t.type === "RESERVE" && t.amount === WAGER),
    ).toBe(true);
  });

  it("should reject creation when the host cannot cover the wager", async () => {
    const host = await getUser("user1");

    await expect(
      createGame(host, "nim", "PUBLIC", new Date("2025-07-02"), START + 1),
    ).rejects.toThrow("Insufficient balance to create wagered game");

    expect(await getBalance(host.userId)).toBe(START);
  });

  it("should not record a transaction when no positive wager is set", async () => {
    const host = await getUser("user2");
    const before = await getBalance(host.userId);

    await createGame(host, "nim", "PUBLIC", new Date("2025-07-03"));

    expect(await getBalance(host.userId)).toBe(before);
  });
});

describe("joinGame (wagered lobby)", () => {
  it("should debit the joiner via RESERVE after they enter a wagered room", async () => {
    const host = await getUser("user0");
    const joiner = await getUser("user1");
    const game = await createGame(host, "nim", "PUBLIC", new Date("2025-08-01"), WAGER);
    const joinerBefore = await getBalance(joiner.userId);

    await joinGame(game.gameId, joiner);

    expect(await getBalance(joiner.userId)).toBe(joinerBefore - WAGER);
    const txs = await getTransactionsByUser(joiner.userId);
    expect(
      txs.some((t) => t.gameId === game.gameId && t.type === "RESERVE" && t.amount === WAGER),
    ).toBe(true);
  });

  it("should reject the join when the user lacks funds for the room wager", async () => {
    const host = await getUser("user2");
    const poor = await getUser("user3");
    const game = await createGame(host, "nim", "PUBLIC", new Date("2025-08-02"), WAGER);

    const rec = await UserRepo.get(poor.userId);
    rec.balance = WAGER - 1;
    await UserRepo.set(poor.userId, rec);

    await expect(joinGame(game.gameId, poor)).rejects.toThrow(
      "Insufficient balance to join wagered game",
    );
    const stored = await GameRepo.get(game.gameId);
    expect(stored.players).toHaveLength(1);
  });
});

describe("leaveWaitingGame (wagered refunds)", () => {
  it("should RELEASE every player when the creator cancels before start", async () => {
    const host = await getUser("user0");
    const joiner = await getUser("user1");
    const game = await createGame(host, "guess", "PUBLIC", new Date("2025-09-01"), WAGER);
    await joinGame(game.gameId, joiner);

    const result = await leaveWaitingGame(game.gameId, host.userId);

    expect(result?.cancelled).toBe(true);
    expect(result?.players).toHaveLength(0);
    expect(new Set(result?.refundedUserIds)).toEqual(new Set([host.userId, joiner.userId]));
    expect(await getBalance(host.userId)).toBe(START);
    expect(await getBalance(joiner.userId)).toBe(START);
  });

  it("should RELEASE only the joiner when they leave and keep the host in the room", async () => {
    const host = await getUser("user2");
    const joiner = await getUser("user3");
    const game = await createGame(host, "nim", "PUBLIC", new Date("2025-09-02"), WAGER);
    await joinGame(game.gameId, joiner);

    const result = await leaveWaitingGame(game.gameId, joiner.userId);

    expect(result?.cancelled).toBe(false);
    expect(result?.players).toEqual([host.userId]);
    expect(result?.refundedUserIds).toEqual([joiner.userId]);
    expect(await getBalance(joiner.userId)).toBe(START);
    expect(await getBalance(host.userId)).toBe(START - WAGER);
  });
});

describe("settleWageredGame", () => {
  async function seedFinishedGame(opts: {
    type: "nim" | "guess" | "pushYourLuck";
    playerIds: string[];
    wagerAmount: number;
    state: unknown;
    createdBy: string;
  }): Promise<string> {
    const chatId = randomUUID();
    return GameRepo.add({
      type: opts.type,
      visibility: "PUBLIC",
      done: true,
      chat: chatId,
      players: opts.playerIds,
      createdAt: new Date("2025-10-01").toISOString(),
      createdBy: opts.createdBy,
      state: opts.state,
      wagerAmount: opts.wagerAmount,
      wagerSettled: false,
    });
  }

  describe("nim", () => {
    it("should pay the nim winner 2 * wager (nextPlayer when remaining is 0)", async () => {
      const p0 = await getUser("user0");
      const p1 = await getUser("user1");
      const state: NimState = {
        remaining: 0,
        nextPlayer: 1,
        abilities: ["passTurn", "removeUpTo5"],
        abilityUsed: [false, false],
      };
      const gameId = await seedFinishedGame({
        type: "nim",
        playerIds: [p0.userId, p1.userId],
        wagerAmount: WAGER,
        state,
        createdBy: p0.userId,
      });

      // No RESERVE in this fixture: settlement only credits WIN (matches unit-style isolation).
      await settleWageredGame(gameId);

      expect(await getBalance(p1.userId)).toBe(START + 2 * WAGER);
      expect(await getBalance(p0.userId)).toBe(START);
      const done = await GameRepo.get(gameId);
      expect(done.wagerSettled).toBe(true);
    });
  });

  describe("guess", () => {
    it("should pay the sole closest guesser 2 * wager in a 2-player game", async () => {
      const p0 = await getUser("user0");
      const p1 = await getUser("user1");
      const state: GuessState = {
        secret: 50,
        guesses: [[10], [49]],
      };
      const gameId = await seedFinishedGame({
        type: "guess",
        playerIds: [p0.userId, p1.userId],
        wagerAmount: WAGER,
        state,
        createdBy: p0.userId,
      });

      await settleWageredGame(gameId);

      expect(await getBalance(p1.userId)).toBe(START + 2 * WAGER);
      expect(await getBalance(p0.userId)).toBe(START);
    });

    it("should skip WIN when the two final guesses are equally close", async () => {
      const p0 = await getUser("user2");
      const p1 = await getUser("user3");
      const state: GuessState = {
        secret: 50,
        guesses: [[40], [60]],
      };
      const gameId = await seedFinishedGame({
        type: "guess",
        playerIds: [p0.userId, p1.userId],
        wagerAmount: WAGER,
        state,
        createdBy: p0.userId,
      });

      await settleWageredGame(gameId);

      expect(await getBalance(p0.userId)).toBe(START);
      expect(await getBalance(p1.userId)).toBe(START);
    });

    it("should not run the 2-player payout branch when more than two seats played", async () => {
      const p0 = await getUser("user0");
      const p1 = await getUser("user1");
      const p2 = await getUser("user2");
      const state: GuessState = {
        secret: 25,
        guesses: [[10], [20], [30]],
      };
      const gameId = await seedFinishedGame({
        type: "guess",
        playerIds: [p0.userId, p1.userId, p2.userId],
        wagerAmount: WAGER,
        state,
        createdBy: p0.userId,
      });

      await settleWageredGame(gameId);

      expect(await getBalance(p0.userId)).toBe(START);
      expect(await getBalance(p1.userId)).toBe(START);
      expect(await getBalance(p2.userId)).toBe(START);
    });
  });

  describe("pushYourLuck", () => {
    it("should pay the unique high scorer the full pool (n * wager)", async () => {
      const p0 = await getUser("user1");
      const p1 = await getUser("user2");
      const state: PushYourLuckState = {
        scores: [12, 4],
        locked: [true, true],
        busted: [false, false],
        lastRoll: [6, 4],
      };
      const gameId = await seedFinishedGame({
        type: "pushYourLuck",
        playerIds: [p0.userId, p1.userId],
        wagerAmount: WAGER,
        state,
        createdBy: p0.userId,
      });

      await settleWageredGame(gameId);

      expect(await getBalance(p0.userId)).toBe(START + 2 * WAGER);
      expect(await getBalance(p1.userId)).toBe(START);
    });

    it("should skip WIN when scores tie among positive totals", async () => {
      const p0 = await getUser("user2");
      const p1 = await getUser("user3");
      const state: PushYourLuckState = {
        scores: [7, 7],
        locked: [true, true],
        busted: [false, false],
        lastRoll: [1, 6],
      };
      const gameId = await seedFinishedGame({
        type: "pushYourLuck",
        playerIds: [p0.userId, p1.userId],
        wagerAmount: WAGER,
        state,
        createdBy: p0.userId,
      });

      await settleWageredGame(gameId);

      expect(await getBalance(p0.userId)).toBe(START);
      expect(await getBalance(p1.userId)).toBe(START);
    });
  });

  describe("idempotency and guards", () => {
    it("should no-op when the game is not marked done", async () => {
      const p0 = await getUser("user0");
      const p1 = await getUser("user1");
      const gameId = await GameRepo.add({
        type: "nim",
        visibility: "PUBLIC",
        done: false,
        chat: randomUUID(),
        players: [p0.userId, p1.userId],
        createdAt: new Date("2025-11-01").toISOString(),
        createdBy: p0.userId,
        state: {
          remaining: 0,
          nextPlayer: 1,
          abilities: ["passTurn", "removeUpTo5"],
          abilityUsed: [false, false],
        } satisfies NimState,
        wagerAmount: WAGER,
      });

      await settleWageredGame(gameId);

      const g = await GameRepo.get(gameId);
      expect(g.wagerSettled).toBeUndefined();
      expect(await getBalance(p1.userId)).toBe(START);
    });

    it("should no-op when wagerAmount is absent or zero", async () => {
      const p0 = await getUser("user0");
      const p1 = await getUser("user1");
      const gameId = await GameRepo.add({
        type: "nim",
        visibility: "PUBLIC",
        done: true,
        chat: randomUUID(),
        players: [p0.userId, p1.userId],
        createdAt: new Date("2025-11-02").toISOString(),
        createdBy: p0.userId,
        wagerAmount: 0,
        state: {
          remaining: 0,
          nextPlayer: 1,
          abilities: ["passTurn", "removeUpTo5"],
          abilityUsed: [false, false],
        } satisfies NimState,
      });

      await settleWageredGame(gameId);

      const g = await GameRepo.get(gameId);
      expect(g.wagerSettled).not.toBe(true);
    });

    it("should not double-pay if called twice after a nim win", async () => {
      const p0 = await getUser("user0");
      const p1 = await getUser("user1");
      const state: NimState = {
        remaining: 0,
        nextPlayer: 0,
        abilities: ["passTurn", "removeUpTo5"],
        abilityUsed: [false, false],
      };
      const gameId = await seedFinishedGame({
        type: "nim",
        playerIds: [p0.userId, p1.userId],
        wagerAmount: WAGER,
        state,
        createdBy: p0.userId,
      });

      await settleWageredGame(gameId);
      const mid = await getBalance(p0.userId);
      await settleWageredGame(gameId);

      expect(await getBalance(p0.userId)).toBe(mid);
      const wins = (await getTransactionsByUser(p0.userId)).filter(
        (t) => t.gameId === gameId && t.type === "WIN",
      );
      expect(wins).toHaveLength(1);
    });
  });
});
