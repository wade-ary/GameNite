import {
  zPushYourLuckMove,
  type PushYourLuckOutcome,
  type PushYourLuckState,
  type PushYourLuckView,
} from "@gamenite/shared";
import { GameService } from "../gameServiceManager.ts";
import { type GameLogic } from "../gameLogic.ts";

function rollDie(): number {
  return Math.floor(Math.random() * 6) + 1;
}

/** True when every player has sat or busted (the round can be scored). */
function allLocked(state: PushYourLuckState): boolean {
  return state.locked.every(Boolean);
}

/**
 * Winner after a normal end: only players with score > 0 can win; one highest score wins.
 * Ties, or no positive scores, produce `noWinners`.
 */
export function computePushYourLuckOutcome(state: PushYourLuckState): PushYourLuckOutcome {
  const contenders = state.scores
    .map((score, index) => ({ score, index }))
    .filter(({ score }) => score > 0);
  if (contenders.length === 0) {
    return { kind: "noWinners" };
  }
  const best = Math.max(...contenders.map((c) => c.score));
  const tops = contenders.filter((c) => c.score === best);
  if (tops.length !== 1) {
    return { kind: "noWinners" };
  }
  return { kind: "winner", winnerIndex: tops[0].index };
}

/**
 * When time runs out: the sole highest score wins (0 can win). Any tie → `noWinners`.
 */
export function computePushYourLuckTimeoutOutcome(state: PushYourLuckState): PushYourLuckOutcome {
  if (state.scores.length === 0) {
    return { kind: "noWinners" };
  }
  const maxScore = Math.max(...state.scores);
  const tops = state.scores
    .map((score, index) => ({ score, index }))
    .filter((x) => x.score === maxScore);
  if (tops.length !== 1) {
    return { kind: "noWinners" };
  }
  return { kind: "winner", winnerIndex: tops[0].index };
}

/** Picks timeout vs normal scoring once every seat is locked. */
function finishedOutcome(state: PushYourLuckState): PushYourLuckOutcome {
  return state.endedByTimeout
    ? computePushYourLuckTimeoutOutcome(state)
    : computePushYourLuckOutcome(state);
}

/** Per-viewer projection of `state`; use `viewerIndex === -1` for spectators. */
function viewAs(state: PushYourLuckState, viewerIndex: number): PushYourLuckView {
  const finished = allLocked(state);
  return {
    finished,
    locked: [...state.locked],
    finalScores: finished ? [...state.scores] : null,
    myPlayerIndex: viewerIndex,
    myScore: viewerIndex >= 0 ? state.scores[viewerIndex] : null,
    myLastRoll: viewerIndex >= 0 ? state.lastRoll[viewerIndex] : null,
    outcome: finished ? finishedOutcome(state) : null,
  };
}

export const pushYourLuckLogic: GameLogic<PushYourLuckState, PushYourLuckView> = {
  minPlayers: 2,
  maxPlayers: 5,
  onlyCreatorCanStart: true,
  start: (numPlayers) => ({
    scores: Array.from({ length: numPlayers }, () => 0),
    locked: Array.from({ length: numPlayers }, () => false),
    busted: Array.from({ length: numPlayers }, () => false),
    lastRoll: Array.from({ length: numPlayers }, () => null),
  }),
  update: (state, payload, playerIndex) => {
    const parsed = zPushYourLuckMove.safeParse(payload);
    if (!parsed.success) return null;
    if (state.locked[playerIndex]) return null;

    if (parsed.data.type === "sit") {
      const locked = state.locked.map((l, i) => (i === playerIndex ? true : l));
      return {
        scores: [...state.scores],
        locked,
        busted: [...state.busted],
        lastRoll: [...state.lastRoll],
      };
    }

    const die = rollDie();
    const newScores = [...state.scores];
    const newLocked = [...state.locked];
    const newBusted = [...state.busted];
    const newLastRoll = state.lastRoll.map((r, i) => (i === playerIndex ? die : r));

    if (die === 1) {
      newScores[playerIndex] = 0;
      newLocked[playerIndex] = true;
      newBusted[playerIndex] = true;
    } else {
      newScores[playerIndex] += die;
    }

    return {
      scores: newScores,
      locked: newLocked,
      busted: newBusted,
      lastRoll: newLastRoll,
    };
  },
  isDone: allLocked,
  viewAs: (state, playerIndex) => viewAs(state, playerIndex),
  tagView: (view) => ({ type: "pushYourLuck", view }),
  describeChatMove: () => null,
  describeMove: (prev, next, payload, playerIndex) => {
    const move = zPushYourLuckMove.parse(payload);
    if (move.type === "sit") {
      return ` sat with ${prev.scores[playerIndex]} points`;
    }
    const roll = next.lastRoll[playerIndex];
    if (roll === null) return " rolled";
    if (roll === 1) {
      return ` rolled 1 — bust!`;
    }
    return ` rolled ${roll} (score ${next.scores[playerIndex]})`;
  },
};

export const pushYourLuckGameService = new GameService<PushYourLuckState, PushYourLuckView>(
  pushYourLuckLogic,
);
