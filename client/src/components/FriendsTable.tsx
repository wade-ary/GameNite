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
        </tr>
      </thead>
      <tbody>
        {friends.map((friend) => (
          <tr key={friend.friendId}>
            <td>{friend.user.display}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
