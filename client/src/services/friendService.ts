import type {
  ErrorMsg,
  FriendInfo,
  FriendRequestInfo,
  FriendRequestsInfo,
  UserAuth,
} from "@gamenite/shared";
import { api, exceptionToErrorMsg } from "./api.ts";
import type { APIResponse } from "../util/types.ts";

const FRIEND_API_URL = `/api/friends`;

export const sendFriendRequest = async (
  auth: UserAuth,
  username: string,
): APIResponse<FriendRequestInfo> => {
  try {
    const res = await api.post<FriendRequestInfo | ErrorMsg>(`${FRIEND_API_URL}/request`, {
      auth,
      payload: { username },
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

export const acceptFriendRequest = async (
  auth: UserAuth,
  requestId: string,
): APIResponse<{ ok: true }> => {
  try {
    const res = await api.post<{ ok: true } | ErrorMsg>(`${FRIEND_API_URL}/${requestId}/accept`, {
      auth,
      payload: {},
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

export const rejectFriendRequest = async (
  auth: UserAuth,
  requestId: string,
): APIResponse<{ ok: true }> => {
  try {
    const res = await api.post<{ ok: true } | ErrorMsg>(`${FRIEND_API_URL}/${requestId}/reject`, {
      auth,
      payload: {},
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

export const removeFriend = async (auth: UserAuth, friendId: string): APIResponse<{ ok: true }> => {
  try {
    const res = await api.delete<{ ok: true } | ErrorMsg>(`${FRIEND_API_URL}/${friendId}`, {
      data: { auth, payload: {} },
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

export const listFriends = async (auth: UserAuth): APIResponse<FriendInfo[]> => {
  try {
    const res = await api.get<FriendInfo[] | ErrorMsg>(`${FRIEND_API_URL}`, {
      params: auth,
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

export const listFriendRequests = async (auth: UserAuth): APIResponse<FriendRequestsInfo> => {
  try {
    const res = await api.get<FriendRequestsInfo | ErrorMsg>(`${FRIEND_API_URL}/request`, {
      params: auth,
    });
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};
