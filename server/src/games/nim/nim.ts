import { GameService } from "../gameServiceManager.ts";
import {
  type NimState,
  type NimView,
  zNimMove,
  zNimAbilityMove,
  zNimNormalMove,
  zNimNormalMoveNumber,
} from "@gamenite/shared";
import { type GameLogic } from "../gameLogic.ts";
import { createAbility } from "./nimSpecialAbility.ts";

const START_NIM_OBJECTS = 21;

function tokenWord(n: number): string {
  if (n === 1) return "one token";
  if (n === 2) return "two tokens";
  if (n === 3) return "three tokens";
  return `${n} tokens`;
}

export const nimLogic: GameLogic<NimState, NimView> = {
  minPlayers: 2,
  maxPlayers: 2,
  start: () => ({ remaining: START_NIM_OBJECTS, nextPlayer: 0, abilityUsed: [false, false] }),
  update: (state, payload, playerIndex) => {
    const { remaining, nextPlayer, abilityUsed } = state;
    if (playerIndex !== nextPlayer) return null;

    // First, parse as the full Nim move union (normal or ability, legacy or new).
    const parsed = zNimMove.safeParse(payload);
    if (parsed.error) return null;
    const move = parsed.data;

    // Legacy simple form: a bare number 1–3, treat as normal take.
    if (typeof move === "number") {
      if (move > remaining) return null;
      return {
        remaining: remaining - move,
        nextPlayer: nextPlayer === 0 ? 1 : 0,
        abilityUsed,
      };
    }

    // Explicit normal move: { kind: "normal", take }
    const normal = zNimNormalMove.safeParse(move);
    if (normal.success) {
      const take = normal.data.take;
      if (take > remaining) return null;
      return {
        remaining: remaining - take,
        nextPlayer: nextPlayer === 0 ? 1 : 0,
        abilityUsed,
      };
    }

    // Ability move: { kind: "ability", ability, amount? }
    const abilityMove = zNimAbilityMove.safeParse(move);
    if (!abilityMove.success) return null;

    const { ability, amount } = abilityMove.data;

    // Reject if this player has already used their special ability.
    if (abilityUsed[playerIndex]) return null;

    const abilityImpl = createAbility(ability);
    const abilityResult = abilityImpl.apply({ remaining, nextPlayer }, playerIndex, amount);
    if (!abilityResult) return null;

    const updatedAbilityUsed: [boolean, boolean] = [...abilityUsed] as [boolean, boolean];
    updatedAbilityUsed[playerIndex] = true;

    return {
      remaining: abilityResult.remaining,
      nextPlayer: abilityResult.nextPlayer,
      abilityUsed: updatedAbilityUsed,
    };
  },
  isDone: ({ remaining }) => remaining === 0,
  viewAs: (state) => state,
  tagView: (view) => ({ type: "nim", view }),
  describeMove: (_prevState, newState, payload) => {
    const parsed = zNimMove.safeParse(payload);
    if (parsed.error) {
      return " made a move";
    }
    const move = parsed.data;

    // Legacy normal number or explicit normal move
    if (typeof move === "number") {
      const took = tokenWord(move);
      if (newState.remaining === 0) {
        return ` took ${took} and lost the game`;
      }
      return ` took ${took}, leaving ${newState.remaining}`;
    }

    const normal = zNimNormalMove.safeParse(move);
    if (normal.success) {
      const took = tokenWord(normal.data.take);
      if (newState.remaining === 0) {
        return ` took ${took} and lost the game`;
      }
      return ` took ${took}, leaving ${newState.remaining}`;
    }

    const abilityMove = zNimAbilityMove.safeParse(move);
    if (!abilityMove.success) {
      return " made a move";
    }

    const { ability, amount } = abilityMove.data;
    switch (ability) {
      case "passTurn":
        return " used their special ability to pass the turn";
      case "add1To3": {
        const change = amount ?? 0;
        return ` used their special ability to add ${tokenWord(change)} (now ${newState.remaining})`;
      }
      case "removeUpTo5": {
        const change = amount ?? 0;
        const took = tokenWord(change);
        if (newState.remaining === 0) {
          return ` used their special ability to take ${took} and lost the game`;
        }
        return ` used their special ability to take ${took}, leaving ${newState.remaining}`;
      }
      default:
        return " used their special ability";
    }
  },
};

export const nimGameService = new GameService<NimState, NimView>(nimLogic);

