import type { FriendInfo } from "@gamenite/shared";

interface FriendsTableProps {
  friends: FriendInfo[];
  loading: boolean;
  error: string | null;
}

/** A table that displays the display names of friends */
export default function FriendsTable({ friends, loading, error }: FriendsTableProps) {
  if (loading) {
    return <div className="smallAndGray">Loading...</div>;
  }

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  if (friends.length === 0) {
    return <div className="smallAndGray">No friends yet :{`(`}</div>;
  }

  return (
    <table className="friendsTable">
      <thead>
        <tr>
          <th>Friend name</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {friends.map((friend) => {
          const statusLabel = friend.isOnline ? "Online" : "Offline";

          return (
            <tr key={friend.friendId}>
              <td>
                <div className="friendNameCell">
                  <span
                    className={`statusDot ${friend.isOnline ? "online" : "offline"}`}
                    aria-hidden="true"
                  />
                  <span>{friend.user.display}</span>
                </div>
              </td>
              <td>
                <span className={`friendStatusBadge ${friend.isOnline ? "online" : "offline"}`}>
                  {statusLabel}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
