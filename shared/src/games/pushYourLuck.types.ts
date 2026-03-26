import { z } from "zod";

/**
 * Internal state for Push Your Luck: per-player running score, whether they
 * are finished (sat or bust), and optional last roll for the UI.
 */
export interface PushYourLuckState {
  scores: number[];
  locked: boolean[];
  busted: boolean[];
  lastRoll: (number | null)[];
  /** When true, the round ended on the clock; winner uses highest score (ties → no winner). */
  endedByTimeout?: boolean;
}

export type PushYourLuckMove = z.infer<typeof zPushYourLuckMove>;
export const zPushYourLuckMove = z.discriminatedUnion("type", [
  z.object({ type: z.literal("roll") }),
  z.object({ type: z.literal("sit") }),
]);

export type PushYourLuckOutcome =
  | { kind: "winner"; winnerIndex: number }
  | { kind: "noWinners" };

/**
 * Player-facing view of Push Your Luck.
 * Other players' scores are omitted; only `myScore` / `myLastRoll` reflect the viewer's row.
 */
export interface PushYourLuckView {
  finished: boolean;
  /** Whether each seat has finished (sat or busted). */
  locked: boolean[];
  /** Final revealed scores for all players (available only after finish). */
  finalScores: number[] | null;
  /** Viewing player's seat, or -1 for spectators. */
  myPlayerIndex: number;
  /** Current score for the viewer only; null when spectating. */
  myScore: number | null;
  /** Last die roll for the viewer only; null when spectating or before first roll. */
  myLastRoll: number | null;
  outcome: PushYourLuckOutcome | null;
}
