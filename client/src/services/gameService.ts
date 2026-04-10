import type { ErrorMsg, GameInfo, GameKey, UserAuth, VisibilityType } from "@gamenite/shared";
import { api, exceptionToErrorMsg } from "./api.ts";
import type { APIResponse } from "../util/types.ts";

const GAME_API_URL = `/api/game`;

/**
 * Sends a POST request to create a game
 */
export const createGame = async (
  auth: UserAuth,
  gameKey: GameKey,
  visibility: VisibilityType,
  wagerAmount?: number,
): APIResponse<GameInfo> => {
  try {
    const res = await api.post<GameInfo | ErrorMsg>(`${GAME_API_URL}/create`, {
      auth,
      payload: { gameKey, visibility, wagerAmount },
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a GET request to get a game
 */
export const getGameById = async (gameId: string): APIResponse<GameInfo> => {
  try {
    const res = await api.get<GameInfo | ErrorMsg>(`${GAME_API_URL}/${gameId}`);
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Sends a POST request for games visible to the authenticated user
 */
export const gameList = async (auth: UserAuth): APIResponse<GameInfo[]> => {
  try {
    const res = await api.post<GameInfo[] | ErrorMsg>(`${GAME_API_URL}/list`, {
      auth,
      payload: {},
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Resolves a private-room invite code to a game id (for opening the game page with join).
 */
export const joinGameByInviteCode = async (
  auth: UserAuth,
  inviteCode: string,
): APIResponse<{ gameId: string }> => {
  try {
    const res = await api.post<{ gameId: string } | ErrorMsg>(`${GAME_API_URL}/join-by-code`, {
      auth,
      payload: { inviteCode },
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Retrieves an invite code for an invite-only game (host only).
 */
export const getInviteCode = async (
  auth: UserAuth,
  gameId: string,
): APIResponse<{ inviteCode: string }> => {
  try {
    const res = await api.post<{ inviteCode: string } | ErrorMsg>(
      `${GAME_API_URL}/${gameId}/invite`,
      {
        auth,
        payload: {},
      },
    );
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};
