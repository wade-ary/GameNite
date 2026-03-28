import type { ErrorMsg, TransactionInfo, UserAuth } from "@gamenite/shared";
import { api, exceptionToErrorMsg } from "./api.ts";
import type { APIResponse } from "../util/types.ts";

const CURRENCY_API_URL = `/api/currency/`;

export type TransactionWithGameType = TransactionInfo & { gameType: string };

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
