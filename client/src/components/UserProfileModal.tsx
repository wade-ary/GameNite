import { useCallback, useEffect, useState } from "react";
import type { SafeUserInfo } from "@gamenite/shared";
import { Check, Clock3, User, UserCheck, UserPlus } from "lucide-react";
import {
  acceptFriendRequest,
  listFriendRequests,
  listFriends,
  sendFriendRequest,
} from "../services/friendService.ts";
import useAuth from "../hooks/useAuth.ts";
import useLoginContext from "../hooks/useLoginContext.ts";
import useTimeSince from "../hooks/useTimeSince.ts";
import "./UserProfileModal.css";

interface UserProfileModalProps {
  user: SafeUserInfo;
  onClose: () => void;
}

type FriendState =
  | "loading"
  | "idle"
  | "sending"
  | "sent"
  | "friends"
  | { type: "incoming"; requestId: string }
  | { type: "accepting"; requestId: string };

function notifyIncomingCount(count: number) {
  window.dispatchEvent(
    new CustomEvent("friendRequestsUpdated", {
      detail: { incomingCount: count },
    }),
  );
}

export default function UserProfileModal({ user, onClose }: UserProfileModalProps) {
  const auth = useAuth();
  const { socket } = useLoginContext();
  const timeSince = useTimeSince();
  const [friendState, setFriendState] = useState<FriendState>("loading");
  const [friendError, setFriendError] = useState<string | null>(null);
  const [incomingCount, setIncomingCount] = useState(0);

  const loadFriendState = useCallback(
    async (showLoading = true) => {
      setFriendError(null);
      if (showLoading) setFriendState("loading");

      const [friendsRes, requestsRes] = await Promise.all([
        listFriends(auth),
        listFriendRequests(auth),
      ]);

      if ("error" in friendsRes) {
        setFriendError(friendsRes.error);
        setFriendState("idle");
        return;
      }

      if ("error" in requestsRes) {
        setFriendError(requestsRes.error);
        setFriendState("idle");
        return;
      }

      setIncomingCount(requestsRes.incoming.length);
      notifyIncomingCount(requestsRes.incoming.length);

      if (friendsRes.some((friend) => friend.user.username === user.username)) {
        setFriendState("friends");
        return;
      }

      const incomingRequest = requestsRes.incoming.find(
        (request) => request.sender.username === user.username,
      );
      if (incomingRequest) {
        setFriendState({ type: "incoming", requestId: incomingRequest.requestId });
        return;
      }

      const outgoingRequest = requestsRes.outgoing.find(
        (request) => request.receiver.username === user.username,
      );
      if (outgoingRequest) {
        setFriendState("sent");
        return;
      }

      setFriendState("idle");
    },
    [auth, user.username],
  );

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadFriendState();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadFriendState]);

  useEffect(() => {
    const handleFriendRequestsUpdated = () => {
      void loadFriendState(false);
    };

    socket.on("friendRequestsUpdated", handleFriendRequestsUpdated);
    return () => {
      socket.off("friendRequestsUpdated", handleFriendRequestsUpdated);
    };
  }, [loadFriendState, socket]);

  const handleSendRequest = async () => {
    setFriendError(null);
    setFriendState("sending");
    const res = await sendFriendRequest(auth, user.username);
    if ("error" in res) {
      setFriendError(res.error);
      setFriendState("idle");
      return;
    }

    setFriendState("sent");
  };

  const handleAcceptRequest = async (requestId: string) => {
    setFriendError(null);
    setFriendState({ type: "accepting", requestId });
    const res = await acceptFriendRequest(auth, requestId);
    if ("error" in res) {
      setFriendError(res.error);
      setFriendState({ type: "incoming", requestId });
      return;
    }

    const nextIncomingCount = Math.max(0, incomingCount - 1);
    setIncomingCount(nextIncomingCount);
    notifyIncomingCount(nextIncomingCount);
    setFriendState("friends");
  };

  return (
    <div
      className="overlay"
      role="presentation"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="modal userProfileModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="userProfileTitle"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modalTitleBar" id="userProfileTitle">
          Profile
          <button type="button" className="modalCloseBtn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="userProfileBanner">
          <div className="userProfileAvatar" aria-hidden="true">
            <User size={36} strokeWidth={1.5} />
          </div>
        </div>

        <div className="userProfileBody">
          <div className="userProfileInfo">
            <div className="userProfileDisplayName">{user.display}</div>
            <div className="userProfileUsername">@{user.username}</div>
            <div className="userProfileMeta">Joined {timeSince(user.createdAt)}</div>
          </div>

          <div className="userProfileActions">
            {friendState === "loading" ? (
              <button type="button" className="narrow userProfileLoadingBtn" disabled>
                <Clock3 size={14} strokeWidth={2.5} />
                Checking…
              </button>
            ) : friendState === "sent" ? (
              <button type="button" className="narrow userProfileSentBtn" disabled>
                <Check size={14} strokeWidth={2.5} />
                Request sent
              </button>
            ) : friendState === "friends" ? (
              <button type="button" className="narrow userProfileFriendsBtn" disabled>
                <UserCheck size={14} strokeWidth={2.5} />
                Already friends
              </button>
            ) : typeof friendState === "object" && friendState.type === "incoming" ? (
              <button
                type="button"
                className="primary narrow userProfileAcceptBtn"
                onClick={() => void handleAcceptRequest(friendState.requestId)}
              >
                <Check size={14} strokeWidth={2.5} />
                Accept request
              </button>
            ) : typeof friendState === "object" && friendState.type === "accepting" ? (
              <button type="button" className="primary narrow userProfileAcceptBtn" disabled>
                <Check size={14} strokeWidth={2.5} />
                Accepting…
              </button>
            ) : (
              <button
                type="button"
                className="primary narrow userProfileAddBtn"
                onClick={() => void handleSendRequest()}
                disabled={friendState === "sending"}
              >
                <UserPlus size={14} strokeWidth={2.5} />
                {friendState === "sending" ? "Sending…" : "Add friend"}
              </button>
            )}
            {friendError && <p className="error-message">{friendError}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
