import { z } from "zod";
import { withAuth, zFriendRequestPayload } from "@gamenite/shared";
import type { RestAPI } from "../types.ts";
import { checkAuth } from "../services/auth.service.ts";
import {
  acceptFriendRequest,
  listFriendRequests,
  listFriends,
  rejectFriendRequest,
  removeFriend,
  sendFriendRequest,
} from "../services/friend.service.ts";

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
  if (err.message === "User not found") return 404;
  return 400;
}

export const postRequest: RestAPI = async (req, res) => {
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
    const request = await sendFriendRequest(user, body.data.payload.username, new Date());
    res.send(request);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to send request";
    res.status(err instanceof Error ? errorStatus(err) : 400).send({ error: message });
  }
};

export const postAccept: RestAPI<{ ok: true }, { requestId: string }> = async (req, res) => {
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
    await acceptFriendRequest(user, req.params.requestId);
    res.send({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to accept request";
    res.status(err instanceof Error ? errorStatus(err) : 400).send({ error: message });
  }
};

export const postReject: RestAPI<{ ok: true }, { requestId: string }> = async (req, res) => {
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
    await rejectFriendRequest(user, req.params.requestId);
    res.send({ ok: true });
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
