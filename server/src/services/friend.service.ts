import type { FriendInfo, FriendRequestInfo, FriendRequestsInfo } from "@gamenite/shared";
import { FriendRepo, FriendRequestRepo } from "../repository.ts";
import { type FriendRequestRecord, type FriendRecord } from "../models.ts";
import { getUserByUsername } from "./auth.service.ts";
import { isUserOnline } from "./presence.service.ts";
import { populateSafeUserInfo } from "./user.service.ts";
import type { UserWithId } from "../types.ts";

export { markUserOnline, resetPresenceTracking } from "./presence.service.ts";

function canonicalPair(userA: string, userB: string): [string, string] {
  return userA < userB ? [userA, userB] : [userB, userA];
}

async function getFriendRecords(): Promise<Array<{ id: string; record: FriendRecord }>> {
  const keys = await FriendRepo.getAllKeys();
  if (keys.length === 0) return [];
  const records = await FriendRepo.getMany(keys);
  return keys.map((id, index) => ({ id, record: records[index] }));
}

async function getFriendRequestRecords(): Promise<
  Array<{ id: string; record: FriendRequestRecord }>
> {
  const keys = await FriendRequestRepo.getAllKeys();
  if (keys.length === 0) return [];
  const records = await FriendRequestRepo.getMany(keys);
  return keys.map((id, index) => ({ id, record: records[index] }));
}

async function toFriendRequestInfo(
  requestId: string,
  record: FriendRequestRecord,
): Promise<FriendRequestInfo> {
  return {
    requestId,
    sender: await populateSafeUserInfo(record.senderId),
    receiver: await populateSafeUserInfo(record.receiverId),
    status: record.status,
    createdAt: new Date(record.createdAt),
  };
}

async function toFriendInfo(
  friendId: string,
  record: FriendRecord,
  userId: string,
): Promise<FriendInfo> {
  const otherId = record.user1Id === userId ? record.user2Id : record.user1Id;
  return {
    friendId,
    user: await populateSafeUserInfo(otherId),
    createdAt: new Date(record.createdAt),
    isOnline: isUserOnline(otherId),
  };
}

export async function listFriendUserIds(userId: string): Promise<string[]> {
  const friends = await getFriendRecords();
  return friends.flatMap(({ record }) => {
    if (record.user1Id === userId) return [record.user2Id];
    if (record.user2Id === userId) return [record.user1Id];
    return [];
  });
}

export async function areFriends(userA: string, userB: string): Promise<boolean> {
  const [user1Id, user2Id] = canonicalPair(userA, userB);
  const friends = await getFriendRecords();
  return friends.some(({ record }) => record.user1Id === user1Id && record.user2Id === user2Id);
}

async function createFriendRecord(userA: string, userB: string, createdAt: Date): Promise<string> {
  const [user1Id, user2Id] = canonicalPair(userA, userB);
  return FriendRepo.add({
    user1Id,
    user2Id,
    createdAt: createdAt.toISOString(),
  });
}

async function findFriendRecordId(userA: string, userB: string): Promise<string | null> {
  const [user1Id, user2Id] = canonicalPair(userA, userB);
  const friends = await getFriendRecords();
  const match = friends.find(
    ({ record }) => record.user1Id === user1Id && record.user2Id === user2Id,
  );
  return match ? match.id : null;
}

export async function sendFriendRequest(
  user: UserWithId,
  receiverUsername: string,
  createdAt: Date,
): Promise<FriendRequestInfo> {
  const receiver = await getUserByUsername(receiverUsername);
  if (!receiver) throw new Error("User not found");
  if (receiver.userId === user.userId) throw new Error("Cannot friend yourself");
  if (await areFriends(user.userId, receiver.userId)) {
    throw new Error("Already friends");
  }

  const requests = await getFriendRequestRecords();
  const existing = requests.find(({ record }) => {
    if (record.status !== "PENDING") return false;
    const isForward = record.senderId === user.userId && record.receiverId === receiver.userId;
    const isBackward = record.senderId === receiver.userId && record.receiverId === user.userId;
    return isForward || isBackward;
  });
  if (existing) throw new Error("A pending request already exists");

  const requestId = await FriendRequestRepo.add({
    senderId: user.userId,
    receiverId: receiver.userId,
    status: "PENDING",
    createdAt: createdAt.toISOString(),
  });

  return toFriendRequestInfo(requestId, {
    senderId: user.userId,
    receiverId: receiver.userId,
    status: "PENDING",
    createdAt: createdAt.toISOString(),
  });
}

export async function acceptFriendRequest(
  user: UserWithId,
  requestId: string,
): Promise<FriendInfo> {
  const request = await FriendRequestRepo.find(requestId);
  if (!request) {
    throw new Error("This friend request no longer exists");
  }
  if (request.receiverId !== user.userId) {
    throw new Error("Not authorized to accept this request");
  }
  if (request.status !== "PENDING") {
    throw new Error("Request is not pending");
  }

  request.status = "ACCEPTED";
  await FriendRequestRepo.set(requestId, request);

  const existingId = await findFriendRecordId(request.senderId, request.receiverId);
  const friendId = existingId
    ? existingId
    : await createFriendRecord(request.senderId, request.receiverId, new Date());
  const friendRecord = await FriendRepo.get(friendId);
  return toFriendInfo(friendId, friendRecord, user.userId);
}

export async function rejectFriendRequest(
  user: UserWithId,
  requestId: string,
): Promise<FriendRequestInfo> {
  const request = await FriendRequestRepo.find(requestId);
  if (!request) {
    throw new Error("This friend request no longer exists");
  }
  if (request.receiverId !== user.userId) {
    throw new Error("Not authorized to reject this request");
  }
  if (request.status !== "PENDING") {
    throw new Error("Request is not pending");
  }

  request.status = "DECLINED";
  await FriendRequestRepo.set(requestId, request);
  return toFriendRequestInfo(requestId, request);
}

export async function listFriends(user: UserWithId): Promise<FriendInfo[]> {
  const friends = await getFriendRecords();
  const relevant = friends.filter(
    ({ record }) => record.user1Id === user.userId || record.user2Id === user.userId,
  );
  const info = await Promise.all(
    relevant.map(({ id, record }) => toFriendInfo(id, record, user.userId)),
  );
  return info.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function listFriendRequests(user: UserWithId): Promise<FriendRequestsInfo> {
  const requests = await getFriendRequestRecords();
  const pending = requests.filter(({ record }) => record.status === "PENDING");
  const incoming = pending.filter(({ record }) => record.receiverId === user.userId);
  const outgoing = pending.filter(({ record }) => record.senderId === user.userId);

  const incomingInfo = await Promise.all(
    incoming.map(({ id, record }) => toFriendRequestInfo(id, record)),
  );
  const outgoingInfo = await Promise.all(
    outgoing.map(({ id, record }) => toFriendRequestInfo(id, record)),
  );

  return {
    incoming: incomingInfo.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    outgoing: outgoingInfo.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
  };
}

export async function removeFriend(user: UserWithId, friendId: string): Promise<FriendInfo> {
  const friend = await FriendRepo.find(friendId);
  if (!friend) {
    throw new Error("you're no longer friends with this user");
  }
  if (friend.user1Id !== user.userId && friend.user2Id !== user.userId) {
    throw new Error("Not authorized to remove this friend");
  }
  await FriendRepo.delete(friendId);
  return toFriendInfo(friendId, friend, user.userId);
}
