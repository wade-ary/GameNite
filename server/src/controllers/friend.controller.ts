import { z } from "zod";
import { withAuth, zFriendRequestPayload } from "@gamenite/shared";
import type { GameServer, RestAPI, UserWithId } from "../types.ts";
import { checkAuth, getUserByUsername } from "../services/auth.service.ts";
import {
  acceptFriendRequest,
  listFriendRequests,
  listFriends,
  rejectFriendRequest,
  removeFriend,
  sendFriendRequest,
} from "../services/friend.service.ts";
import { userBalanceRoom } from "../socketRooms.ts";

const zAuthQuery = z.object({
  username: z.string(),
  password: z.string(),
});

export function authFromQuery(query: unknown): { username: string; password: string } | null {
  const parsed = zAuthQuery.safeParse(query);
  return parsed.success ? parsed.data : null;
}

export function errorStatus(err: Error): number {
  if (err.message.startsWith("Not authorized")) return 403;
  if (
    err.message === "User not found" ||
    err.message === "This friend request no longer exists" ||
    err.message === "you're no longer friends with this user"
  ) {
    return 404;
  }
  return 400;
}

async function emitFriendRequestsUpdated(io: GameServer, user: UserWithId | null) {
  if (!user) return;
  const requests = await listFriendRequests(user);
  io.to(userBalanceRoom(user.userId)).emit("friendRequestsUpdated", {
    incomingCount: requests.incoming.length,
  });
}

export const makePostRequest =
  (io: GameServer): RestAPI =>
  async (req, res) => {
    const body = withAuth(zFriendRequestPayload).safeParse(req.body);
    if (body.error) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    try {
      const receiver = await getUserByUsername(body.data.payload.username);
      const request = await sendFriendRequest(user, body.data.payload.username, new Date());
      res.send(request);
      await Promise.all([
        emitFriendRequestsUpdated(io, user),
        emitFriendRequestsUpdated(io, receiver),
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to send request";
      res.status(err instanceof Error ? errorStatus(err) : 400).send({ error: message });
    }
  };

export const makePostAccept =
  (io: GameServer): RestAPI<{ ok: true }, { requestId: string }> =>
  async (req, res) => {
    const body = withAuth(z.object({})).safeParse(req.body);
    if (body.error) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    try {
      const requests = await listFriendRequests(user);
      const matchingRequest = requests.incoming.find(
        (request) => request.requestId === req.params.requestId,
      );
      await acceptFriendRequest(user, req.params.requestId);
      res.send({ ok: true });

      const sender = matchingRequest
        ? await getUserByUsername(matchingRequest.sender.username)
        : null;
      await Promise.all([
        emitFriendRequestsUpdated(io, user),
        emitFriendRequestsUpdated(io, sender),
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to accept request";
      res.status(err instanceof Error ? errorStatus(err) : 400).send({ error: message });
    }
  };

export const makePostReject =
  (io: GameServer): RestAPI<{ ok: true }, { requestId: string }> =>
  async (req, res) => {
    const body = withAuth(z.object({})).safeParse(req.body);
    if (body.error) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    try {
      const requests = await listFriendRequests(user);
      const matchingRequest = requests.incoming.find(
        (request) => request.requestId === req.params.requestId,
      );
      await rejectFriendRequest(user, req.params.requestId);
      res.send({ ok: true });

      const sender = matchingRequest
        ? await getUserByUsername(matchingRequest.sender.username)
        : null;
      await Promise.all([
        emitFriendRequestsUpdated(io, user),
        emitFriendRequestsUpdated(io, sender),
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to reject request";
      res.status(err instanceof Error ? errorStatus(err) : 400).send({ error: message });
    }
  };

export const deleteFriend: RestAPI<{ ok: true }, { friendId: string }> = async (req, res) => {
  const body = withAuth(z.object({})).safeParse(req.body);
  if (body.error) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    await removeFriend(user, req.params.friendId);
    res.send({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to remove friend";
    res.status(err instanceof Error ? errorStatus(err) : 400).send({ error: message });
  }
};

export const getFriends: RestAPI = async (req, res) => {
  const auth = authFromQuery(req.query);
  if (!auth) {
    res.status(400).send({ error: "Missing credentials" });
    return;
  }

  const user = await checkAuth(auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    res.send(await listFriends(user));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to fetch friends";
    res.status(err instanceof Error ? errorStatus(err) : 400).send({ error: message });
  }
};

export const getRequests: RestAPI = async (req, res) => {
  const auth = authFromQuery(req.query);
  if (!auth) {
    res.status(400).send({ error: "Missing credentials" });
    return;
  }

  const user = await checkAuth(auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    res.send(await listFriendRequests(user));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to fetch requests";
    res.status(err instanceof Error ? errorStatus(err) : 400).send({ error: message });
  }
};
