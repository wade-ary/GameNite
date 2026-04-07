import "./Friends.css";
import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import type { FriendInfo, FriendRequestsInfo } from "@gamenite/shared";
import useAuth from "../hooks/useAuth.ts";
import useLoginContext from "../hooks/useLoginContext.ts";
import {
  acceptFriendRequest,
  listFriends,
  listFriendRequests,
  rejectFriendRequest,
  sendFriendRequest,
} from "../services/friendService.ts";
import FriendsTable from "../components/FriendsTable.tsx";
import UserLink from "../components/UserLink.tsx";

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

  const setRequestsAndNotify = (nextRequests: FriendRequestsInfo) => {
    setRequests(nextRequests);
    window.dispatchEvent(
      new CustomEvent("friendRequestsUpdated", {
        detail: { incomingCount: nextRequests.incoming.length },
      }),
    );
  };

  const refresh = async () => {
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
  };

  useEffect(() => {
    const load = async () => {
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
    };

    void load();
  }, [auth]);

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

    socket.on("friendPresenceUpdated", handleFriendPresenceUpdated);
    return () => {
      socket.off("friendPresenceUpdated", handleFriendPresenceUpdated);
    };
  }, [socket]);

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

  return (
    <div className="content friendsPage">
      <h2 className="iconHeading">
        <Users size={20} strokeWidth={2.5} />
        Friends
      </h2>

      <div className="spacedSection card">
        <h3>Send request</h3>
        <div className="friendForm">
          <input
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

      <div className="spacedSection card">
        <h3>Incoming requests</h3>
        {loading ? (
          <div className="smallAndGray">Loading...</div>
        ) : requests.incoming.length === 0 ? (
          <div className="smallAndGray">No incoming requests</div>
        ) : (
          <div className="dottedList" role="list">
            {requests.incoming.map((request) => (
              <div className="dottedListItem requestRow" role="listitem" key={request.requestId}>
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
        )}
      </div>

      <div className="spacedSection card">
        <h3>Outgoing requests</h3>
        {loading ? (
          <div className="smallAndGray">Loading...</div>
        ) : requests.outgoing.length === 0 ? (
          <div className="smallAndGray">No outgoing requests</div>
        ) : (
          <div className="dottedList" role="list">
            {requests.outgoing.map((request) => (
              <div className="dottedListItem requestRow" role="listitem" key={request.requestId}>
                <UserLink user={request.receiver} />
                <div className="smallAndGray">Pending</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="spacedSection card">
        <h3>Friends list</h3>
        <FriendsTable friends={friends} loading={loading} error={friendsError} />
      </div>
    </div>
  );
}
