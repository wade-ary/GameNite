import { checkAuth } from "../services/auth.service.ts";
import { getTransactionsByUser } from "../services/currency.service.ts";
import type { RestAPI } from "../types.ts";
import { authFromQuery, errorStatus } from "./friend.controller.ts";

/**
 * Handle GET requests to `/api/currency/` by returning the authenticated
 * user's full wager transaction history, ordered newest-first.
 *
 * Each entry is a `TransactionInfo` record enriched with the human-readable
 * game type name (`gameType`). The client uses this list to render the
 * Wager History page and to reconstruct the running balance table.
 */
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
