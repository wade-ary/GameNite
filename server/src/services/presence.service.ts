const socketsByUserId = new Map<string, Set<string>>();
const userIdBySocketId = new Map<string, string>();

/** Mark a socket as online for a user. Returns true only on offline -> online transition. */
export function markUserOnline(userId: string, socketId: string): boolean {
  const existingUserId = userIdBySocketId.get(socketId);
  if (existingUserId && existingUserId !== userId) {
    markUserOffline(socketId);
  }

  const wasOnline = isUserOnline(userId);
  const socketIds = socketsByUserId.get(userId) ?? new Set<string>();
  socketIds.add(socketId);
  socketsByUserId.set(userId, socketIds);
  userIdBySocketId.set(socketId, userId);
  return !wasOnline;
}

/**
 * Remove a socket from presence tracking.
 * Returns the affected user ID and whether they transitioned fully offline.
 */
export function markUserOffline(
  socketId: string,
): { userId: string; becameOffline: boolean } | null {
  const userId = userIdBySocketId.get(socketId);
  if (!userId) return null;

  userIdBySocketId.delete(socketId);
  const socketIds = socketsByUserId.get(userId);
  if (!socketIds) return { userId, becameOffline: true };

  socketIds.delete(socketId);
  if (socketIds.size === 0) {
    socketsByUserId.delete(userId);
    return { userId, becameOffline: true };
  }

  return { userId, becameOffline: false };
}

/** Whether the user currently has at least one active subscribed socket. */
export function isUserOnline(userId: string): boolean {
  return (socketsByUserId.get(userId)?.size ?? 0) > 0;
}

/** Clear all tracked presence state, mainly for test isolation. */
export function resetPresenceTracking(): void {
  socketsByUserId.clear();
  userIdBySocketId.clear();
}
