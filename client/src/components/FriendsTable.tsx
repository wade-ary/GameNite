import type { FriendInfo } from "@gamenite/shared";
import UserLink from "./UserLink.tsx";

interface FriendsTableProps {
  friends: FriendInfo[];
  loading: boolean;
  error: string | null;
  onRemoveFriend: (friendId: string) => void | Promise<void>;
  removingFriendId: string | null;
}

/** A list that displays friends with online status and a remove button */
export default function FriendsTable({
  friends,
  loading,
  error,
  onRemoveFriend,
  removingFriendId,
}: FriendsTableProps) {
  if (loading) return <div className="smallAndGray">Loading...</div>;
  if (error) return <div className="error-message">{error}</div>;
  if (friends.length === 0) return <div className="smallAndGray">No friends yet :{`(`}</div>;

  return (
    <table className="friendsTable">
      <thead>
        <tr>
          <th scope="col">Friend</th>
          <th scope="col">Status</th>
          <th scope="col">Action</th>
        </tr>
      </thead>
      <tbody>
        {friends.map((friend) => (
          <tr key={friend.friendId}>
            <td>
              <div className="friendNameCell">
                <span
                  className={`statusDot ${friend.isOnline ? "online" : "offline"}`}
                  aria-label={friend.isOnline ? "Online" : "Offline"}
                />
                <UserLink user={friend.user} />
              </div>
            </td>
            <td>
              <div className="friendStatusRow">
                <span className={`friendStatusBadge ${friend.isOnline ? "online" : "offline"}`}>
                  {friend.isOnline ? "Online" : "Offline"}
                </span>
              </div>
            </td>
            <td>
              <button
                type="button"
                className="friendRemoveBtn narrow"
                disabled={removingFriendId === friend.friendId}
                onClick={() => void onRemoveFriend(friend.friendId)}
              >
                Remove
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
