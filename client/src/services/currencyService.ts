import type { ErrorMsg, TransactionInfo, UserAuth } from "@gamenite/shared";
import { api, exceptionToErrorMsg } from "./api.ts";
import type { APIResponse } from "../util/types.ts";

const CURRENCY_API_URL = `/api/currency/`;

/**
 * A `TransactionInfo` record enriched with the display name of the game type
 * (e.g. `"Nim"`, `"Guess"`) that the transaction belongs to.
 */
export type TransactionWithGameType = TransactionInfo & { gameType: string };

/**
 * Fetch the authenticated user's full wager transaction history from the server.
 *
 * Transactions are returned newest-first and each entry includes the
 * human-readable game type label so the Wager History page can render
 * them without a secondary lookup.
 *
 * @param auth - Credentials for the currently logged-in user
 * @returns An array of transactions or an `ErrorMsg` on failure
 */
export const listTransactions = async (auth: UserAuth): APIResponse<TransactionWithGameType[]> => {
  try {
    const res = await api.get<TransactionWithGameType[] | ErrorMsg>(`${CURRENCY_API_URL}`, {
      params: auth,
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};
