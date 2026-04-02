import { z } from "zod";
import { type SafeUserInfo } from "./user.types.ts";

export type FriendRequestStatus = z.infer<typeof zFriendRequestStatus>;
export const zFriendRequestStatus = z.enum(["PENDING", "ACCEPTED", "DECLINED"]);

export interface FriendRequestInfo {
  requestId: string;
  sender: SafeUserInfo;
  receiver: SafeUserInfo;
  status: FriendRequestStatus;
  createdAt: Date;
}

export interface FriendInfo {
  friendId: string;
  user: SafeUserInfo;
  createdAt: Date;
  isOnline: boolean;
}

export interface FriendRequestsInfo {
  incoming: FriendRequestInfo[];
  outgoing: FriendRequestInfo[];
}

export type FriendRequestPayload = z.infer<typeof zFriendRequestPayload>;
export const zFriendRequestPayload = z.object({
  username: z.string(),
});
