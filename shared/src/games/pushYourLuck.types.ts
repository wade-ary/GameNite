import { z } from "zod";

/**
 * The internal state of Push Your Luck keeps track of:
 * - `scores`: running total per player (0 after a bust on rolling 1)
 * - `locked`: whether each player has sat or busted
 * - `busted`: whether they finished the round on a roll of 1
 * - `lastRoll`: last die value per player for the UI
 * - `endedByTimeout`: when set, the round clock ended the game (highest score wins; ties → no winner)
 */
export interface PushYourLuckState {
  scores: number[];
  locked: boolean[];
  busted: boolean[];
  lastRoll: (number | null)[];
  endedByTimeout?: boolean;
}

/**
 * A move in Push Your Luck is either `roll` (d6; 1 busts) or `sit` (lock in the current score).
 */
export type PushYourLuckMove = z.infer<typeof zPushYourLuckMove>;
export const zPushYourLuckMove = z.discriminatedUnion("type", [
  z.object({ type: z.literal("roll") }),
  z.object({ type: z.literal("sit") }),
]);

/**
 * After the round ends: either a single `winnerIndex`, or `noWinners` (tie or no qualifying score).
 */
export type PushYourLuckOutcome = { kind: "winner"; winnerIndex: number } | { kind: "noWinners" };

/**
 * The view of Push Your Luck for a particular player or watcher.
 * Until `finished`, other players' scores stay hidden; only `myScore` and `myLastRoll`
 * describe the viewer's row. Spectators use `myPlayerIndex === -1`.
 */
export interface PushYourLuckView {
  finished: boolean;
  /** Whether each seat has finished (sat or busted). */
  locked: boolean[];
  /** Final scores for all players; only set after the round ends. */
  finalScores: number[] | null;
  /** Viewing player's seat index, or -1 for spectators. */
  myPlayerIndex: number;
  /** Current score for the viewer only; null when spectating. */
  myScore: number | null;
  /** Last die roll for the viewer only; null when spectating or before the first roll. */
  myLastRoll: number | null;
  /** Win / no-winner result; null until the round is done. */
  outcome: PushYourLuckOutcome | null;
}
