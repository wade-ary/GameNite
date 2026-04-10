import "./Friends.css";
import { useCallback, useEffect, useState } from "react";
import { Users } from "lucide-react";
import type { FriendInfo, FriendRequestsInfo } from "@gamenite/shared";
import useAuth from "../hooks/useAuth.ts";
import useLoginContext from "../hooks/useLoginContext.ts";
import {
  acceptFriendRequest,
  listFriends,
  listFriendRequests,
  rejectFriendRequest,
  removeFriend,
  sendFriendRequest,
} from "../services/friendService.ts";
import FriendsTable from "../components/FriendsTable.tsx";
import UserLink from "../components/UserLink.tsx";
import ConfirmationModal from "../components/ConfirmationModal.tsx";

type FriendsTab = "friends" | "requests" | "outgoing";

export default function Friends() {
  const auth = useAuth();
  const { socket } = useLoginContext();
  const [friends, setFriends] = useState<FriendInfo[]>([]);
  const [friendsError, setFriendsError] = useState<string | null>(null);
  const [requests, setRequests] = useState<FriendRequestsInfo>({ incoming: [], outgoing: [] });
  const [username, setUsername] = useState<string>("");
  const [message, setMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [tab, setTab] = useState<FriendsTab>("friends");
  const [removingFriendId, setRemovingFriendId] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<FriendInfo | null>(null);

  const setRequestsAndNotify = (nextRequests: FriendRequestsInfo) => {
    setRequests(nextRequests);
    window.dispatchEvent(
      new CustomEvent("friendRequestsUpdated", {
        detail: { incomingCount: nextRequests.incoming.length },
      }),
    );
  };

  const refresh = useCallback(async () => {
    setLoading(true);
    const [friendsRes, requestsRes] = await Promise.all([
      listFriends(auth),
      listFriendRequests(auth),
    ]);

    if ("error" in friendsRes) {
      setFriendsError(friendsRes.error);
      setFriends([]);
    } else {
      setFriendsError(null);
      setFriends(friendsRes);
    }

    if (!("error" in requestsRes)) setRequestsAndNotify(requestsRes);
    setLoading(false);
  }, [auth]);

  useEffect(() => {
    const load = async () => {
      await refresh();
    };
    void load();
  }, [refresh]);

  // Poll for request updates every 30s (same cadence as sidenav)
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void refresh();
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, [refresh]);

  useEffect(() => {
    const handleFriendPresenceUpdated = ({
      username,
      isOnline,
    }: {
      username: string;
      isOnline: boolean;
    }) => {
      setFriends((current) =>
        current.map((friend) =>
          friend.user.username === username ? { ...friend, isOnline } : friend,
        ),
      );
    };

    const handleFriendRequestsUpdated = () => {
      void refresh();
    };

    socket.on("friendPresenceUpdated", handleFriendPresenceUpdated);
    socket.on("friendRequestsUpdated", handleFriendRequestsUpdated);
    return () => {
      socket.off("friendPresenceUpdated", handleFriendPresenceUpdated);
      socket.off("friendRequestsUpdated", handleFriendRequestsUpdated);
    };
  }, [refresh, socket]);

  const handleSendRequest = async () => {
    setMessage(null);
    if (!username.trim()) {
      setMessage({ text: "Enter a username to send a request", type: "error" });
      return;
    }
    const res = await sendFriendRequest(auth, username.trim());
    if ("error" in res) {
      setMessage({ text: res.error, type: "error" });
      return;
    }
    setUsername("");
    setMessage({ text: "Friend request sent", type: "success" });
    await refresh();
  };

  const handleAccept = async (requestId: string) => {
    const res = await acceptFriendRequest(auth, requestId);
    if ("error" in res) {
      setMessage({ text: res.error, type: "error" });
      return;
    }
    setMessage({ text: "Friend request accepted", type: "success" });
    await refresh();
  };

  const handleReject = async (requestId: string) => {
    const res = await rejectFriendRequest(auth, requestId);
    if ("error" in res) {
      setMessage({ text: res.error, type: "error" });
      return;
    }
    setMessage({ text: "Friend request declined", type: "success" });
    await refresh();
  };

  const handleRemoveFriend = (friendId: string) => {
    const friend = friends.find((f) => f.friendId === friendId) ?? null;
    setConfirmRemove(friend);
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemove) return;
    const { friendId } = confirmRemove;
    setConfirmRemove(null);
    setMessage(null);
    setRemovingFriendId(friendId);
    const res = await removeFriend(auth, friendId);
    setRemovingFriendId(null);
    if ("error" in res) {
      setMessage({ text: res.error, type: "error" });
      return;
    }
    setMessage({ text: "Friend removed", type: "success" });
    await refresh();
  };

  const incomingCount = requests.incoming.length;

  return (
    <>
      <div className="content friendsPage">
        <div className="sectionTitle">
          <h2 className="iconHeading">
            <Users size={20} strokeWidth={2.5} />
            Friends
          </h2>
        </div>

        <div className="card">
          <div className="cardHeader">Send request</div>
          <div className="cardBody">
            <div className="friendForm">
              <input
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Username"
              />
              <button className="primary narrow" onClick={handleSendRequest}>
                Send
              </button>
            </div>
            {message && (
              <p className={message.type === "error" ? "error-message" : "success-message"}>
                {message.text}
              </p>
            )}
          </div>
        </div>

        <div className="card cardFill">
          <div className="cardHeader">
            <div className="tabs">
              <button
                className={`tab ${tab === "friends" ? "tab--active" : ""}`}
                onClick={() => setTab("friends")}
              >
                Friends
              </button>
              <button
                className={`tab ${tab === "requests" ? "tab--active" : ""}`}
                onClick={() => setTab("requests")}
              >
                Requests
                {incomingCount > 0 && (
                  <span className="notifBadge" aria-hidden="true" style={{ marginLeft: "0.35rem" }}>
                    {incomingCount}
                  </span>
                )}
              </button>
              <button
                className={`tab ${tab === "outgoing" ? "tab--active" : ""}`}
                onClick={() => setTab("outgoing")}
              >
                Outgoing Requests
              </button>
            </div>
          </div>
          <div className="cardBody">
            {tab === "friends" && (
              <FriendsTable
                friends={friends}
                loading={loading}
                error={friendsError}
                onRemoveFriend={handleRemoveFriend}
                removingFriendId={removingFriendId}
              />
            )}
            {tab === "requests" &&
              (loading ? (
                <div className="smallAndGray">Loading...</div>
              ) : requests.incoming.length === 0 ? (
                <div className="smallAndGray">No incoming requests</div>
              ) : (
                <div className="requestList" role="list">
                  {requests.incoming.map((request) => (
                    <div className="requestRow" role="listitem" key={request.requestId}>
                      <UserLink user={request.sender} />
                      <div className="rowActions">
                        <button
                          className="primary narrow"
                          onClick={() => handleAccept(request.requestId)}
                        >
                          Accept
                        </button>
                        <button className="narrow" onClick={() => handleReject(request.requestId)}>
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            {tab === "outgoing" &&
              (loading ? (
                <div className="smallAndGray">Loading...</div>
              ) : requests.outgoing.length === 0 ? (
                <div className="smallAndGray">No outgoing requests</div>
              ) : (
                <div className="requestList" role="list">
                  {requests.outgoing.map((request) => (
                    <div className="requestRow" role="listitem" key={request.requestId}>
                      <UserLink user={request.receiver} />
                      <div className="smallAndGray">Pending</div>
                    </div>
                  ))}
                </div>
              ))}
          </div>
        </div>
      </div>
      {confirmRemove && (
        <ConfirmationModal
          title="Remove friend"
          message={`Are you sure you want to remove ${confirmRemove.user.display}?`}
          confirmLabel="Remove"
          onConfirm={() => void handleConfirmRemove()}
          onCancel={() => setConfirmRemove(null)}
        />
      )}
    </>
  );
}
