import { createRepo } from "./keyv.ts";
import type {
  AuthRecord,
  ChatRecord,
  CommentRecord,
  FriendRecord,
  FriendRequestRecord,
  GameRecord,
  MessageRecord,
  ThreadRecord,
  TransactionRecord,
  UserRecord,
} from "./models.ts";

export const AuthRepo = createRepo<AuthRecord>("auth");
export const ChatRepo = createRepo<ChatRecord>("chat");
export const CommentRepo = createRepo<CommentRecord>("comment");
export const FriendRepo = createRepo<FriendRecord>("friend");
export const FriendRequestRepo = createRepo<FriendRequestRecord>("friend_request");
export const GameRepo = createRepo<GameRecord>("game");
export const MessageRepo = createRepo<MessageRecord>("message");
export const ThreadRepo = createRepo<ThreadRecord>("thread");
export const TransactionRepo = createRepo<TransactionRecord>("transaction");
export const UserRepo = createRepo<UserRecord>("user");
