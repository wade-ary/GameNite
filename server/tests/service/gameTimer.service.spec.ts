import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameServer } from "../../src/types.ts";
import {
  getGameTimerUpdate,
  hasActiveGameTimer,
  startGameTimer,
  startGameTimerBroadcast,
  stopGameTimer,
} from "../../src/services/gameTimer.service.ts";

const GAME_ID = "game-1";
const OTHER_GAME_ID = "game-2";
const BROADCAST_GAME_ID = "game-3";

afterEach(() => {
  stopGameTimer(GAME_ID);
  stopGameTimer(OTHER_GAME_ID);
  stopGameTimer(BROADCAST_GAME_ID);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("startGameTimer", () => {
  it("emits an immediate tick and marks the timer active", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const onTick = vi.fn();

    startGameTimer({
      gameId: GAME_ID,
      durationMs: 5000,
      warningMs: 1500,
      tickMs: 1000,
      onTick,
    });

    expect(hasActiveGameTimer(GAME_ID)).toBe(true);
    expect(onTick).toHaveBeenCalledTimes(1);
    expect(onTick).toHaveBeenLastCalledWith({
      gameId: GAME_ID,
      timeRemainingMs: 5000,
      warning: false,
      ended: false,
    });
  });

  it("updates warning and ended flags as time passes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const onTick = vi.fn();
    const onExpired = vi.fn();

    startGameTimer({
      gameId: GAME_ID,
      durationMs: 3000,
      warningMs: 1000,
      tickMs: 1000,
      onTick,
      onExpired,
    });

    vi.advanceTimersByTime(2000);
    expect(onTick).toHaveBeenLastCalledWith({
      gameId: GAME_ID,
      timeRemainingMs: 1000,
      warning: true,
      ended: false,
    });

    vi.advanceTimersByTime(1000);
    expect(onTick).toHaveBeenLastCalledWith({
      gameId: GAME_ID,
      timeRemainingMs: 0,
      warning: false,
      ended: true,
    });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(hasActiveGameTimer(GAME_ID)).toBe(false);
  });

  it("stops ticking after stopGameTimer is called", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const onTick = vi.fn();

    startGameTimer({
      gameId: GAME_ID,
      durationMs: 5000,
      warningMs: 0,
      tickMs: 1000,
      onTick,
    });
    stopGameTimer(GAME_ID);

    vi.advanceTimersByTime(5000);
    expect(onTick).toHaveBeenCalledTimes(1);
    expect(hasActiveGameTimer(GAME_ID)).toBe(false);
  });

  it("restarts an existing timer and only expires the latest one", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const onExpiredOld = vi.fn();
    const onExpiredNew = vi.fn();

    startGameTimer({
      gameId: GAME_ID,
      durationMs: 1000,
      warningMs: 0,
      tickMs: 1000,
      onExpired: onExpiredOld,
    });

    startGameTimer({
      gameId: GAME_ID,
      durationMs: 3000,
      warningMs: 0,
      tickMs: 1000,
      onExpired: onExpiredNew,
    });

    vi.advanceTimersByTime(1000);
    expect(onExpiredOld).not.toHaveBeenCalled();
    expect(onExpiredNew).not.toHaveBeenCalled();

    vi.advanceTimersByTime(2000);
    expect(onExpiredNew).toHaveBeenCalledTimes(1);
    expect(hasActiveGameTimer(GAME_ID)).toBe(false);
  });
});

describe("getGameTimerUpdate", () => {
  it("returns null when no timer exists", () => {
    expect(getGameTimerUpdate(GAME_ID)).toBeNull();
  });

  it("returns the current update for an active timer", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    startGameTimer({
      gameId: OTHER_GAME_ID,
      durationMs: 2500,
      warningMs: 1200,
      tickMs: 500,
    });

    vi.advanceTimersByTime(1500);
    expect(getGameTimerUpdate(OTHER_GAME_ID)).toStrictEqual({
      gameId: OTHER_GAME_ID,
      timeRemainingMs: 1000,
      warning: true,
      ended: false,
    });
  });
});

describe("startGameTimerBroadcast", () => {
  it("broadcasts timer updates to the game room", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    const io = {
      to: vi.fn(() => io),
      emit: vi.fn(),
    } as unknown as GameServer;

    startGameTimerBroadcast(io, {
      gameId: BROADCAST_GAME_ID,
      durationMs: 2000,
      warningMs: 500,
      tickMs: 1000,
    });

    expect(io.to).toHaveBeenCalledWith(BROADCAST_GAME_ID);
    expect(io.emit).toHaveBeenCalledWith("gameTimerUpdated", {
      gameId: BROADCAST_GAME_ID,
      timeRemainingMs: 2000,
      warning: false,
      ended: false,
    });
  });
});
