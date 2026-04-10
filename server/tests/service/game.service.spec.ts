import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  createGame,
  findGameIdByInviteCode,
  getGames,
  getInviteCode,
  joinGame,
} from "../../src/services/game.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";
import { FriendRepo, GameRepo } from "../../src/repository.ts";

const resolveInviteGameId = findGameIdByInviteCode as (
  inviteCode: string,
) => Promise<string | null>;

async function getUser(username: string) {
  const user = await getUserByUsername(username);
  if (!user) throw new Error(`Missing test user ${username}`);
  return user;
}

describe("joinGame", () => {
  it("should add a user to a public game", async () => {
    const host = await getUser("user0");
    const joiner = await getUser("user1");

    const game = await createGame(host, "nim", "PUBLIC", new Date("2025-01-01"));
    const joined = await joinGame(game.gameId, joiner);

    expect(joined.players.map((p) => p.username)).toEqual(["user0", "user1"]);
    expect(joined.status).toBe("waiting");
  });

  it("should reject invalid game ids", async () => {
    const joiner = await getUser("user1");
    await expect(joinGame(randomUUID().toString(), joiner)).rejects.toThrow("joining invalid game");
  });

  it("should reject started, done, already-joined, or full games", async () => {
    const host = await getUser("user0");
    const joiner = await getUser("user1");
    const other = await getUser("user2");

    const game = await createGame(host, "nim", "PUBLIC", new Date("2025-02-02"));

    await expect(joinGame(game.gameId, host)).rejects.toThrow("joining game they are in already");

    const started = await GameRepo.get(game.gameId);
    started.state = { started: true };
    await GameRepo.set(game.gameId, started);
    await expect(joinGame(game.gameId, joiner)).rejects.toThrow("joining game that started");

    started.state = undefined;
    started.done = true;
    await GameRepo.set(game.gameId, started);
    await expect(joinGame(game.gameId, joiner)).rejects.toThrow("joining game that is done");

    started.done = false;
    await GameRepo.set(game.gameId, started);
    await joinGame(game.gameId, joiner);
    await expect(joinGame(game.gameId, other)).rejects.toThrow("Game full");
  });

  it("should enforce friends-only games for non-hosts", async () => {
    const host = await getUser("user0");
    const joiner = await getUser("user1");

    const game = await createGame(host, "nim", "FRIENDS_ONLY", new Date("2025-03-03"));

    await expect(joinGame(game.gameId, joiner)).rejects.toThrow(
      "403 Forbidden: You are not permitted to join this game",
    );

    const [user1Id, user2Id] = [host.userId, joiner.userId].toSorted();
    await FriendRepo.add({
      user1Id,
      user2Id,
      createdAt: new Date("2025-03-03").toISOString(),
    });

    const joined = await joinGame(game.gameId, joiner);
    expect(joined.players.map((p) => p.username)).toEqual(["user0", "user1"]);
  });

  it("should enforce invite-only games for non-hosts", async () => {
    const host = await getUser("user2");
    const joiner = await getUser("user3");

    const game = await createGame(host, "nim", "INVITE_ONLY", new Date("2025-04-04"));
    await expect(joinGame(game.gameId, joiner)).rejects.toThrow(
      "403 Forbidden: You are not permitted to join this game",
    );
    await expect(joinGame(game.gameId, joiner, "bad-code")).rejects.toThrow(
      "403 Forbidden: You are not permitted to join this game",
    );

    const stored = await GameRepo.get(game.gameId);
    const joined = await joinGame(game.gameId, joiner, stored.inviteCode);
    expect(joined.players.map((p) => p.username)).toEqual(["user2", "user3"]);
  });
});

describe("getGames", () => {
  it("should show public games broadly, friends-only games selectively, and invite-only games only to their host or existing players", async () => {
    const host = await getUser("user0");
    const friend = await getUser("user1");
    const stranger = await getUser("user3");

    const [user1Id, user2Id] = [host.userId, friend.userId].toSorted();
    await FriendRepo.add({
      user1Id,
      user2Id,
      createdAt: new Date("2025-05-05").toISOString(),
    });

    const publicGame = await createGame(host, "nim", "PUBLIC", new Date("2025-05-05T10:00:00Z"));
    const friendsGame = await createGame(
      host,
      "guess",
      "FRIENDS_ONLY",
      new Date("2025-05-05T11:00:00Z"),
    );
    const inviteOnlyGame = await createGame(
      host,
      "nim",
      "INVITE_ONLY",
      new Date("2025-05-05T12:00:00Z"),
    );

    const inviteOnlyStored = await GameRepo.get(inviteOnlyGame.gameId);
    await joinGame(inviteOnlyGame.gameId, friend, inviteOnlyStored.inviteCode);

    const hostVisible = await getGames(host.userId);
    expect(hostVisible.map((game) => game.gameId)).toContain(publicGame.gameId);
    expect(hostVisible.map((game) => game.gameId)).toContain(friendsGame.gameId);
    expect(hostVisible.map((game) => game.gameId)).toContain(inviteOnlyGame.gameId);

    const friendVisible = await getGames(friend.userId);
    expect(friendVisible.map((game) => game.gameId)).toContain(publicGame.gameId);
    expect(friendVisible.map((game) => game.gameId)).toContain(friendsGame.gameId);
    expect(friendVisible.map((game) => game.gameId)).toContain(inviteOnlyGame.gameId);

    const strangerVisible = await getGames(stranger.userId);
    expect(strangerVisible.map((game) => game.gameId)).toContain(publicGame.gameId);
    expect(strangerVisible.map((game) => game.gameId)).not.toContain(friendsGame.gameId);
    expect(strangerVisible.map((game) => game.gameId)).not.toContain(inviteOnlyGame.gameId);
  });
});

describe("getInviteCode", () => {
  it("should enforce private invite access rules and persist a generated invite code", async () => {
    const host = await getUser("user2");
    const stranger = await getUser("user3");

    await expect(getInviteCode(randomUUID().toString(), host)).rejects.toThrow("Game not found");

    const publicGame = await createGame(host, "nim", "PUBLIC", new Date("2025-06-06"));
    await expect(getInviteCode(publicGame.gameId, host)).rejects.toThrow("Game is not invite-only");

    const inviteOnlyGame = await createGame(host, "nim", "INVITE_ONLY", new Date("2025-06-07"));
    await expect(getInviteCode(inviteOnlyGame.gameId, stranger)).rejects.toThrow(
      "Not authorized to view invite",
    );

    const stored = await GameRepo.get(inviteOnlyGame.gameId);
    stored.inviteCode = undefined;
    await GameRepo.set(inviteOnlyGame.gameId, stored);

    const firstCode = await getInviteCode(inviteOnlyGame.gameId, host);
    expect(firstCode).toEqual(expect.any(String));

    const persisted = await GameRepo.get(inviteOnlyGame.gameId);
    expect(persisted.inviteCode).toBe(firstCode);

    const secondCode = await getInviteCode(inviteOnlyGame.gameId, host);
    expect(secondCode).toBe(firstCode);
  });
});

describe("findGameIdByInviteCode", () => {
  it("should return the game id for a matching invite-only room code", async () => {
    const host = await getUser("user0");
    const game = await createGame(host, "nim", "INVITE_ONLY", new Date("2025-12-01"));
    const stored = await GameRepo.get(game.gameId);
    const code = stored.inviteCode;
    expect(code).toEqual(expect.any(String));
    if (!code) throw new Error("Expected invite-only game to have an invite code");

    expect(await resolveInviteGameId(code)).toBe(game.gameId);
    expect(await resolveInviteGameId(`  ${code.toUpperCase()}  `)).toBe(game.gameId);
  });

  it("should return null for a wrong code or finished invite-only game", async () => {
    expect(await resolveInviteGameId("not-a-real-invite-code")).toBeNull();

    const host = await getUser("user1");
    const game = await createGame(host, "nim", "INVITE_ONLY", new Date("2025-12-02"));
    const stored = await GameRepo.get(game.gameId);
    const inviteCode = stored.inviteCode;
    expect(inviteCode).toEqual(expect.any(String));
    if (!inviteCode) throw new Error("Expected invite-only game to have an invite code");

    stored.done = true;
    await GameRepo.set(game.gameId, stored);

    expect(await resolveInviteGameId(inviteCode)).toBeNull();
  });
});
