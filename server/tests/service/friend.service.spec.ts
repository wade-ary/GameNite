import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  acceptFriendRequest,
  areFriends,
  listFriendRequests,
  listFriendUserIds,
  listFriends,
  markUserOnline,
  rejectFriendRequest,
  removeFriend,
  resetPresenceTracking,
  sendFriendRequest,
} from "../../src/services/friend.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";
import { FriendRepo, FriendRequestRepo } from "../../src/repository.ts";

const resetPresence: () => void = resetPresenceTracking;
const setUserOnline: (userId: string, socketId: string) => boolean = markUserOnline;

async function getUser(username: string) {
  const user = await getUserByUsername(username);
  if (!user) throw new Error(`Missing test user ${username}`);
  return user;
}

describe("areFriends", () => {
  it("should respect canonical ordering", async () => {
    const user0 = await getUser("user0");
    const user1 = await getUser("user1");

    const [user1Id, user2Id] = [user0.userId, user1.userId].toSorted();
    await FriendRepo.add({
      user1Id,
      user2Id,
      createdAt: new Date("2025-01-01").toISOString(),
    });

    await expect(areFriends(user1.userId, user0.userId)).resolves.toBe(true);
  });

  it("should return false when no friendship exists", async () => {
    const user0 = await getUser("user0");
    const user1 = await getUser("user1");
    await expect(areFriends(user0.userId, user1.userId)).resolves.toBe(false);
  });
});

describe("sendFriendRequest", () => {
  it("should create a pending request and list incoming/outgoing", async () => {
    const sender = await getUser("user0");
    const createdAt = new Date("2025-02-02T03:04:05Z");

    const request = await sendFriendRequest(sender, "user1", createdAt);
    expect(request.status).toBe("PENDING");
    expect(request.sender.username).toBe("user0");
    expect(request.receiver.username).toBe("user1");
    expect(request.createdAt.getTime()).toBe(createdAt.getTime());

    const senderLists = await listFriendRequests(sender);
    expect(senderLists.outgoing).toHaveLength(1);
    expect(senderLists.incoming).toHaveLength(0);

    const receiver = await getUser("user1");
    const receiverLists = await listFriendRequests(receiver);
    expect(receiverLists.incoming).toHaveLength(1);
    expect(receiverLists.outgoing).toHaveLength(0);
  });

  it("should reject invalid requests", async () => {
    const sender = await getUser("user0");
    const receiver = await getUser("user1");
    const createdAt = new Date("2025-03-03T00:00:00Z");

    await expect(sendFriendRequest(sender, "nope", createdAt)).rejects.toThrow("User not found");
    await expect(sendFriendRequest(sender, "user0", createdAt)).rejects.toThrow(
      "Cannot friend yourself",
    );

    const first = await sendFriendRequest(sender, "user1", createdAt);
    await expect(sendFriendRequest(sender, "user1", createdAt)).rejects.toThrow(
      "A pending request already exists",
    );
    await expect(sendFriendRequest(receiver, "user0", createdAt)).rejects.toThrow(
      "A pending request already exists",
    );

    await acceptFriendRequest(receiver, first.requestId);
    await expect(sendFriendRequest(sender, "user1", createdAt)).rejects.toThrow("Already friends");
  });
});

describe("acceptFriendRequest", () => {
  it("should accept a pending request and create a friend record", async () => {
    const sender = await getUser("user2");
    const receiver = await getUser("user3");
    const request = await sendFriendRequest(sender, "user3", new Date("2025-04-01"));

    const friendInfo = await acceptFriendRequest(receiver, request.requestId);
    expect(friendInfo.user.username).toBe("user2");
    expect(friendInfo.createdAt).toBeInstanceOf(Date);
    await expect(areFriends(sender.userId, receiver.userId)).resolves.toBe(true);
  });

  it("should reuse an existing friend record if present", async () => {
    const user0 = await getUser("user0");
    const user1 = await getUser("user1");

    const [user1Id, user2Id] = [user0.userId, user1.userId].toSorted();
    const existingFriendId = await FriendRepo.add({
      user1Id,
      user2Id,
      createdAt: new Date("2025-01-10").toISOString(),
    });

    const requestId = await FriendRequestRepo.add({
      senderId: user0.userId,
      receiverId: user1.userId,
      status: "PENDING",
      createdAt: new Date("2025-01-11").toISOString(),
    });

    const friendInfo = await acceptFriendRequest(user1, requestId);
    expect(friendInfo.friendId).toBe(existingFriendId);
  });

  it("should reject unauthorized or non-pending accept attempts", async () => {
    const sender = await getUser("user0");
    const receiver = await getUser("user1");
    const other = await getUser("user2");
    const request = await sendFriendRequest(sender, "user1", new Date("2025-05-05"));

    await expect(acceptFriendRequest(other, request.requestId)).rejects.toThrow(
      "Not authorized to accept this request",
    );

    await acceptFriendRequest(receiver, request.requestId);
    await expect(acceptFriendRequest(receiver, request.requestId)).rejects.toThrow(
      "Request is not pending",
    );
  });

  it("should reject missing requests gracefully", async () => {
    const receiver = await getUser("user1");

    await expect(acceptFriendRequest(receiver, randomUUID().toString())).rejects.toThrow(
      "This friend request no longer exists",
    );
  });
});

describe("rejectFriendRequest", () => {
  it("should reject a pending request", async () => {
    const sender = await getUser("user2");
    const receiver = await getUser("user0");
    const request = await sendFriendRequest(sender, "user0", new Date("2025-06-01"));

    const info = await rejectFriendRequest(receiver, request.requestId);
    expect(info.status).toBe("DECLINED");
    expect(info.receiver.username).toBe("user0");
  });

  it("should reject unauthorized or non-pending reject attempts", async () => {
    const sender = await getUser("user2");
    const receiver = await getUser("user0");
    const other = await getUser("user3");
    const request = await sendFriendRequest(sender, "user0", new Date("2025-07-01"));

    await expect(rejectFriendRequest(other, request.requestId)).rejects.toThrow(
      "Not authorized to reject this request",
    );

    await rejectFriendRequest(receiver, request.requestId);
    await expect(rejectFriendRequest(receiver, request.requestId)).rejects.toThrow(
      "Request is not pending",
    );
  });

  it("should reject missing requests gracefully", async () => {
    const receiver = await getUser("user0");

    await expect(rejectFriendRequest(receiver, randomUUID().toString())).rejects.toThrow(
      "This friend request no longer exists",
    );
  });
});

describe("listFriends", () => {
  it("should list friends sorted by createdAt desc", async () => {
    const user0 = await getUser("user0");
    const user1 = await getUser("user1");
    const user2 = await getUser("user2");

    const [a1, a2] = [user0.userId, user1.userId].toSorted();
    const [b1, b2] = [user0.userId, user2.userId].toSorted();

    await FriendRepo.add({
      user1Id: a1,
      user2Id: a2,
      createdAt: new Date("2025-01-01").toISOString(),
    });
    await FriendRepo.add({
      user1Id: b1,
      user2Id: b2,
      createdAt: new Date("2025-02-01").toISOString(),
    });

    const friends = await listFriends(user0);
    expect(friends).toHaveLength(2);
    expect(friends[0].createdAt.getTime()).toBeGreaterThan(friends[1].createdAt.getTime());
    expect([friends[0].user.username, friends[1].user.username]).toEqual(
      expect.arrayContaining(["user1", "user2"]),
    );
    expect(friends.every((friend) => friend.isOnline === false)).toBe(true);
  });

  it("should report online friends based on active presence", async () => {
    resetPresence();

    const user0 = await getUser("user0");
    const user1 = await getUser("user1");
    const [user1Id, user2Id] = [user0.userId, user1.userId].toSorted();

    await FriendRepo.add({
      user1Id,
      user2Id,
      createdAt: new Date("2025-03-01").toISOString(),
    });

    setUserOnline(user1.userId, "socket-user1");

    const friends = await listFriends(user0);
    expect(friends).toHaveLength(1);
    expect(friends[0].user.username).toBe("user1");
    expect(friends[0].isOnline).toBe(true);
  });
});

describe("listFriendRequests", () => {
  it("should list pending incoming/outgoing requests sorted by createdAt desc", async () => {
    const user0 = await getUser("user0");
    const user1 = await getUser("user1");
    const user2 = await getUser("user2");

    await FriendRequestRepo.add({
      senderId: user1.userId,
      receiverId: user0.userId,
      status: "PENDING",
      createdAt: new Date("2025-02-01").toISOString(),
    });
    await FriendRequestRepo.add({
      senderId: user2.userId,
      receiverId: user0.userId,
      status: "PENDING",
      createdAt: new Date("2025-03-01").toISOString(),
    });
    await FriendRequestRepo.add({
      senderId: user0.userId,
      receiverId: user2.userId,
      status: "ACCEPTED",
      createdAt: new Date("2025-04-01").toISOString(),
    });

    const result = await listFriendRequests(user0);
    expect(result.outgoing).toHaveLength(0);
    expect(result.incoming).toHaveLength(2);
    expect(result.incoming[0].createdAt.getTime()).toBeGreaterThan(
      result.incoming[1].createdAt.getTime(),
    );
    expect(result.incoming.map((info) => info.sender.username)).toEqual(["user2", "user1"]);
  });
});

describe("removeFriend", () => {
  it("should remove a friend when authorized", async () => {
    const user0 = await getUser("user0");
    const user1 = await getUser("user1");
    const [user1Id, user2Id] = [user0.userId, user1.userId].toSorted();

    const friendId = await FriendRepo.add({
      user1Id,
      user2Id,
      createdAt: new Date("2025-08-08").toISOString(),
    });

    const info = await removeFriend(user0, friendId);
    expect(info.user.username).toBe("user1");
    await expect(areFriends(user0.userId, user1.userId)).resolves.toBe(false);
  });

  it("should reject removal attempts by non-friends", async () => {
    const user0 = await getUser("user0");
    const user1 = await getUser("user1");
    const user2 = await getUser("user2");
    const [user1Id, user2Id] = [user1.userId, user2.userId].toSorted();

    const friendId = await FriendRepo.add({
      user1Id,
      user2Id,
      createdAt: new Date("2025-09-09").toISOString(),
    });

    await expect(removeFriend(user0, friendId)).rejects.toThrow(
      "Not authorized to remove this friend",
    );
  });

  it("should allow either party in the friendship to remove", async () => {
    const user0 = await getUser("user0");
    const user1 = await getUser("user1");
    const [a, b] = [user0.userId, user1.userId].toSorted();

    const friendId = await FriendRepo.add({
      user1Id: a,
      user2Id: b,
      createdAt: new Date("2025-10-10").toISOString(),
    });

    // Remove initiated by user1 (not user0 as in the other test)
    const info = await removeFriend(user1, friendId);
    expect(info.user.username).toBe("user0");
    await expect(areFriends(user0.userId, user1.userId)).resolves.toBe(false);
  });

  it("should explain when the friendship was already removed", async () => {
    const user0 = await getUser("user0");

    await expect(removeFriend(user0, randomUUID().toString())).rejects.toThrow(
      "you're no longer friends with this user",
    );
  });
});

describe("listFriendUserIds", () => {
  it("should return IDs of all friends for a user", async () => {
    const user0 = await getUser("user0");
    const user1 = await getUser("user1");
    const user2 = await getUser("user2");

    const [a1, a2] = [user0.userId, user1.userId].toSorted();
    const [b1, b2] = [user0.userId, user2.userId].toSorted();

    await FriendRepo.add({
      user1Id: a1,
      user2Id: a2,
      createdAt: new Date("2025-01-01").toISOString(),
    });
    await FriendRepo.add({
      user1Id: b1,
      user2Id: b2,
      createdAt: new Date("2025-02-01").toISOString(),
    });

    const ids = await listFriendUserIds(user0.userId);
    expect(ids).toHaveLength(2);
    expect(ids).toEqual(expect.arrayContaining([user1.userId, user2.userId]));
  });

  it("should return the opposite ID when the user is stored second in the pair", async () => {
    const user0 = await getUser("user0");
    const user2 = await getUser("user2");
    const [user1Id, user2Id] = [user0.userId, user2.userId].toSorted();

    await FriendRepo.add({
      user1Id,
      user2Id,
      createdAt: new Date("2025-02-15").toISOString(),
    });

    await expect(listFriendUserIds(user2.userId)).resolves.toEqual([user0.userId]);
  });

  it("should return the opposite ID when the user is stored second in the pair", async () => {
    const user0 = await getUser("user0");
    const user2 = await getUser("user2");
    const [user1Id, user2Id] = [user0.userId, user2.userId].toSorted();

    await FriendRepo.add({
      user1Id,
      user2Id,
      createdAt: new Date("2025-02-15").toISOString(),
    });

    await expect(listFriendUserIds(user2.userId)).resolves.toEqual([user0.userId]);
  });

  it("should return an empty array when user has no friends", async () => {
    const user0 = await getUser("user0");
    const ids = await listFriendUserIds(user0.userId);
    expect(ids).toEqual([]);
  });
});

describe("sendFriendRequest (after decline)", () => {
  it("should allow re-sending a request after a previous one was declined", async () => {
    const sender = await getUser("user0");
    const receiver = await getUser("user1");
    const createdAt = new Date("2025-11-01T00:00:00Z");

    const first = await sendFriendRequest(sender, "user1", createdAt);
    await rejectFriendRequest(receiver, first.requestId);

    // A declined request should not block a new pending request
    const second = await sendFriendRequest(sender, "user1", createdAt);
    expect(second.status).toBe("PENDING");
  });
});

describe("acceptFriendRequest (sender cannot accept)", () => {
  it("should reject an attempt by the sender to accept their own request", async () => {
    const sender = await getUser("user0");
    const request = await sendFriendRequest(sender, "user1", new Date("2025-12-01"));
    await expect(acceptFriendRequest(sender, request.requestId)).rejects.toThrow(
      "Not authorized to accept this request",
    );
  });
});

describe("rejectFriendRequest (sender cannot reject)", () => {
  it("should reject an attempt by the sender to reject their own outgoing request", async () => {
    const sender = await getUser("user0");
    const request = await sendFriendRequest(sender, "user1", new Date("2025-12-15"));
    await expect(rejectFriendRequest(sender, request.requestId)).rejects.toThrow(
      "Not authorized to reject this request",
    );
  });
});

describe("listFriends (empty)", () => {
  it("should return an empty array when the user has no friends", async () => {
    const user0 = await getUser("user0");
    const friends = await listFriends(user0);
    expect(friends).toHaveLength(0);
  });
});

describe("listFriendRequests (outgoing)", () => {
  it("should list pending outgoing requests sorted by createdAt desc", async () => {
    const user0 = await getUser("user0");

    await FriendRequestRepo.add({
      senderId: user0.userId,
      receiverId: (await getUser("user1")).userId,
      status: "PENDING",
      createdAt: new Date("2025-05-01").toISOString(),
    });
    await FriendRequestRepo.add({
      senderId: user0.userId,
      receiverId: (await getUser("user2")).userId,
      status: "PENDING",
      createdAt: new Date("2025-06-01").toISOString(),
    });

    const result = await listFriendRequests(user0);
    expect(result.outgoing).toHaveLength(2);
    expect(result.incoming).toHaveLength(0);
    expect(result.outgoing[0].createdAt.getTime()).toBeGreaterThan(
      result.outgoing[1].createdAt.getTime(),
    );
    expect(result.outgoing.map((r) => r.receiver.username)).toEqual(["user2", "user1"]);
  });
});
