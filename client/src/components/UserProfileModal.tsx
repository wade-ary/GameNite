import { useState } from "react";
import type { SafeUserInfo } from "@gamenite/shared";
import { User, UserPlus, Check } from "lucide-react";
import { sendFriendRequest } from "../services/friendService.ts";
import useAuth from "../hooks/useAuth.ts";
import useTimeSince from "../hooks/useTimeSince.ts";
import "./UserProfileModal.css";

interface UserProfileModalProps {
  user: SafeUserInfo;
  onClose: () => void;
}

type FriendState = "idle" | "loading" | "sent" | { error: string };

export default function UserProfileModal({ user, onClose }: UserProfileModalProps) {
  const auth = useAuth();
  const timeSince = useTimeSince();
  const [friendState, setFriendState] = useState<FriendState>("idle");

  const handleSendRequest = async () => {
    setFriendState("loading");
    const res = await sendFriendRequest(auth, user.username);
    if ("error" in res) {
      setFriendState({ error: res.error });
    } else {
      setFriendState("sent");
    }
  };

  return (
    <div className="overlay" role="presentation" onClick={(e) => { e.stopPropagation(); onClose(); }}>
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
            {friendState === "sent" ? (
              <button type="button" className="narrow userProfileSentBtn" disabled>
                <Check size={14} strokeWidth={2.5} />
                Request sent
              </button>
            ) : (
              <button
                type="button"
                className="primary narrow userProfileAddBtn"
                onClick={() => void handleSendRequest()}
                disabled={friendState === "loading"}
              >
                <UserPlus size={14} strokeWidth={2.5} />
                {friendState === "loading" ? "Sending…" : "Add friend"}
              </button>
            )}
            {typeof friendState === "object" && (
              <p className="error-message">{friendState.error}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
