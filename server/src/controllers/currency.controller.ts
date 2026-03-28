import { checkAuth } from "../services/auth.service.ts";
import { getTransactionsByUser } from "../services/currency.service.ts";
import type { RestAPI } from "../types.ts";
import { authFromQuery, errorStatus } from "./friend.controller.ts";

export const getTransactions: RestAPI = async (req, res) => {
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
    res.send(await getTransactionsByUser(user.userId));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to fetch friends";
    res.status(err instanceof Error ? errorStatus(err) : 400).send({ error: message });
  }
};
