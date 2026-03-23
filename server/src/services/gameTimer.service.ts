import { type GameTimerUpdate } from "@gamenite/shared";
import { type GameServer } from "../types.ts";

export interface GameTimerStartOptions {
  gameId: string;
  durationMs: number;
  warningMs: number;
  tickMs?: number;
  onTick?: (update: GameTimerUpdate) => void;
  onExpired?: () => void;
}

interface GameTimerEntry {
  gameId: string;
  durationMs: number;
  warningMs: number;
  tickMs: number;
  startedAtMs: number;
  interval: NodeJS.Timeout;
  onTick?: (update: GameTimerUpdate) => void;
  onExpired?: () => void;
}

// gameId -> GameTimerEntry
const timers = new Map<string, GameTimerEntry>();

function computeUpdate(entry: GameTimerEntry): GameTimerUpdate {
  const elapsedMs = Date.now() - entry.startedAtMs;
  const remainingMs = Math.max(0, entry.durationMs - elapsedMs);
  return {
    gameId: entry.gameId,
    timeRemainingMs: Math.ceil(remainingMs),
    warning: remainingMs > 0 && remainingMs <= entry.warningMs,
    ended: remainingMs <= 0,
  };
}

/**
 * Starts (or restarts) a timer for a given game
 */
export function startGameTimer(options: GameTimerStartOptions) {
  stopGameTimer(options.gameId);

  const entry: GameTimerEntry = {
    gameId: options.gameId,
    durationMs: Math.max(0, options.durationMs),
    warningMs: Math.max(0, options.warningMs),
    tickMs: options.tickMs ?? 1000,
    startedAtMs: Date.now(),
    interval: setInterval(() => {
      const update = computeUpdate(entry);
      entry.onTick?.(update);
      if (update.ended) {
        stopGameTimer(entry.gameId);
        entry.onExpired?.();
      }
    }, options.tickMs ?? 1000),
    onTick: options.onTick,
    onExpired: options.onExpired,
  };

  timers.set(options.gameId, entry);

  // Emit an immediate update so clients don't wait for the first tick
  entry.onTick?.(computeUpdate(entry));
}

export function stopGameTimer(gameId: string) {
  const entry = timers.get(gameId);
  if (!entry) return;
  clearInterval(entry.interval);
  timers.delete(gameId);
}

export function getGameTimerUpdate(gameId: string): GameTimerUpdate | null {
  const entry = timers.get(gameId);
  if (!entry) return null;
  return computeUpdate(entry);
}

export function hasActiveGameTimer(gameId: string): boolean {
  return timers.has(gameId);
}

/**
 * Helper to broadcast timer updates to all sockets in the game room
 */
export function startGameTimerBroadcast(
  io: GameServer,
  options: Omit<GameTimerStartOptions, "onTick">,
) {
  startGameTimer({
    ...options,
    onTick: (update) => {
      io.to(options.gameId).emit("gameTimerUpdated", update);
    },
  });
}
