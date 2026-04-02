import { type SafeUserInfo, withAuth, zUserAuth, zUserUpdateRequest } from "@gamenite/shared";
import {
  createUser,
  getUsersByUsername,
  populateSafeUserInfo,
  updateUser,
} from "../services/user.service.ts";
import { type GameServer, type RestAPI, type SocketAPI } from "../types.ts";
import { z } from "zod";
import { checkAuth, enforceAuth, getUserByUsername } from "../services/auth.service.ts";
import { listFriendUserIds } from "../services/friend.service.ts";
import { markUserOnline } from "../services/presence.service.ts";
import { userBalanceRoom } from "../socketRooms.ts";

/**
 * Handles user login by validating credentials.
 * @param req The request containing username and password in the body.
 * @param res The response, either returning the user or an error.
 */
export const postLogin: RestAPI<SafeUserInfo> = async (req, res) => {
  const userAuth = zUserAuth.safeParse(req.body);
  if (!userAuth.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(userAuth.data);
  if (!user) {
    res.send({ error: "Invalid username or password" });
    return;
  }

  res.send(await populateSafeUserInfo(user.userId));
};

/** Notify a user's friends that their presence changed. */
export async function notifyFriendsOfPresenceChange(
  io: GameServer,
  userId: string,
  isOnline: boolean,
): Promise<void> {
  const safeUser = await populateSafeUserInfo(userId);
  const friendIds = await listFriendUserIds(userId);

  for (const friendId of friendIds) {
    io.to(userBalanceRoom(friendId)).emit("friendPresenceUpdated", {
      username: safeUser.username,
      isOnline,
    });
  }
}

/**
 * Subscribe this socket to the authenticated user's balance updates.
 * The server will place the socket into a dedicated room so it can emit
 * balance changes during wager create/join/end.
 */
export const socketSubscribe: SocketAPI = (_socket, _io) => async (body: unknown) => {
  const parsed = withAuth(z.object({})).safeParse(body);
  if (parsed.error) return;

  const user = await enforceAuth(parsed.data.auth);
  await _socket.join(userBalanceRoom(user.userId));

  const becameOnline = markUserOnline(user.userId, _socket.id);
  if (becameOnline) {
    await notifyFriendsOfPresenceChange(_io, user.userId, true);
  }

  // Immediately sync the client's displayed balance with latest DB value.
  _socket.emit("balanceUpdated", await populateSafeUserInfo(user.userId));
};

/**
 * Update a user's information
 * @param req A request containing a new password
 * @param res The response, either returning the updated user or an error
 */
export const postByUsername: RestAPI<SafeUserInfo, { username: string }> = async (req, res) => {
  const body = withAuth(zUserUpdateRequest).safeParse(req.body);
  if (!body.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user || user.username !== req.params.username) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  res.send(await updateUser(req.params.username, body.data.payload));
};

/**
 * Handles the creation of a new user account.
 * @param req The request containing username and password in the body.
 * @param res The response, either returning the created user or an error.
 * @returns A promise resolving to void.
 */
export const postSignup: RestAPI<SafeUserInfo> = async (req, res) => {
  const userAuth = zUserAuth.safeParse(req.body);
  if (!userAuth.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  res.send(await createUser(userAuth.data.username, userAuth.data.password, new Date()));
};

/**
 * Retrieves a user by their username.
 * @param req The request containing the username as a route parameter.
 * @param res The response, either returning the user (200) or an error.
 */
export const getByUsername: RestAPI<SafeUserInfo, { username: string }> = async (req, res) => {
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }
  res.send(await populateSafeUserInfo(user.userId));
};

/**
 * Returns the user information for a list of users
 */
export const postList: RestAPI<SafeUserInfo[]> = async (req, res) => {
  const usernames = z.array(z.string()).safeParse(req.body);
  if (!usernames.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  let users: SafeUserInfo[];
  try {
    users = await getUsersByUsername(usernames.data);
  } catch {
    res.send({ error: "Usernames do not all exist" });
    return;
  }

  res.send(users);
};
