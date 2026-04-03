# Friends Service & Types

This document explains the server-side friend workflow implemented in
`server/src/services/friend.service.ts` and the shared friend types defined in
`shared/src/friend.types.ts`.

## Scope

- Friend relationships and friend requests
- The service functions exposed by `friend.service.ts`
- The shared types used by the service and API payloads

## Key Concepts

- Friend relationships are stored once per pair of users, regardless of who
  initiated the connection.
- Friend requests have a status (`PENDING`, `ACCEPTED`, `DECLINED`) and are
  persisted separately from friend relationships.
- The service returns “safe user info” and online presence data for friend
  lists.

## Data Models (Shared Types)

Defined in `shared/src/friend.types.ts`.

### `FriendRequestStatus`

An enum with the allowed request states:

- `PENDING`
- `ACCEPTED`
- `DECLINED`

### `FriendRequestInfo`

Represents a friend request as returned by the service:

- `requestId`: string
- `sender`: `SafeUserInfo`
- `receiver`: `SafeUserInfo`
- `status`: `FriendRequestStatus`
- `createdAt`: `Date`

### `FriendInfo`

Represents a friend relationship as returned by the service:

- `friendId`: string
- `user`: `SafeUserInfo` (the _other_ user in the friendship)
- `createdAt`: `Date`
- `isOnline`: boolean

### `FriendRequestsInfo`

Aggregated pending requests for a user:

- `incoming`: `FriendRequestInfo[]`
- `outgoing`: `FriendRequestInfo[]`

### `FriendRequestPayload`

Payload for creating a request:

- `username`: string

## Friend Service

Location: `server/src/services/friend.service.ts`.

This service is the primary place where friend requests and friendships are
created, accepted, listed, and removed. It also exports presence utilities
from `presence.service.ts`.

### Repository Usage

- `FriendRepo` for accepted friend relationships
- `FriendRequestRepo` for requests (including declined/accepted history)

Each repo stores raw records. The service converts records into the shared
types above.

### Canonical Pairing

Friend relationships are stored using a canonical ordering of user IDs. The
helper `canonicalPair(userA, userB)` ensures:

- `user1Id` is always the lexicographically smaller ID
- `user2Id` is always the larger ID

This prevents duplicate friendships being stored in opposite order.

### Presence

`toFriendInfo` sets `isOnline` by calling `isUserOnline` for the “other” user
in the relationship.

## Public Service Functions

All functions below live in `server/src/services/friend.service.ts`.

### `listFriendUserIds(userId)`

Returns the list of user IDs that are friends with `userId`.

### `areFriends(userA, userB)`

Returns `true` if a friendship exists between the two users.

### `sendFriendRequest(user, receiverUsername, createdAt)`

Creates a new friend request.

Validations:

- Receiver must exist.
- A user cannot friend themselves.
- Users cannot already be friends.
- A pending request cannot already exist in either direction.

Returns a `FriendRequestInfo` for the newly created request.

### `acceptFriendRequest(user, requestId)`

Accepts a pending request.

Validations:

- Only the request receiver can accept.
- Only `PENDING` requests can be accepted.

Behavior:

- Marks the request as `ACCEPTED`.
- Creates a new friend record if one does not already exist.
- Returns `FriendInfo` for the accepted friendship.

### `rejectFriendRequest(user, requestId)`

Declines a pending request.

Validations:

- Only the request receiver can reject.
- Only `PENDING` requests can be rejected.

Behavior:

- Marks the request as `DECLINED`.
- Returns the updated `FriendRequestInfo`.

### `listFriends(user)`

Returns a list of `FriendInfo` for the user’s friends.

Behavior:

- Only friendships containing the user are included.
- The `user` field is the _other_ user in each relationship.
- Sorted by `createdAt` descending.

### `listFriendRequests(user)`

Returns `FriendRequestsInfo` for pending requests only.

Behavior:

- Incoming requests are those where the user is the receiver.
- Outgoing requests are those where the user is the sender.
- Both arrays are sorted by `createdAt` descending.

### `removeFriend(user, friendId)`

Removes a friendship.

Validations:

- The user must be one of the two users in the friend record.

Behavior:

- Deletes the friendship record.
- Returns `FriendInfo` for the removed friendship.

## Related Files

Service:

- `server/src/services/friend.service.ts`

Shared types:

- `shared/src/friend.types.ts`

Repositories and records:

- `server/src/repository.ts`
- `server/src/models.ts`
