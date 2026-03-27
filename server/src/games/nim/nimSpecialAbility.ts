import type { NimState, NimSpecialAbilityType } from "@gamenite/shared";

type NimCoreState = Pick<NimState, "remaining" | "nextPlayer">;

export abstract class SpecialAbility {
  readonly type: NimSpecialAbilityType;

  protected constructor(type: NimSpecialAbilityType) {
    this.type = type;
  }

  abstract apply(state: NimCoreState, playerIndex: number, amount?: number): NimCoreState | null;
}

export class RemoveUpTo5Ability extends SpecialAbility {
  constructor() {
    super("removeUpTo5");
  }

  apply(state: NimCoreState, playerIndex: number, amount?: number): NimCoreState | null {
    if (amount === undefined || amount === null) return null;
    if (!Number.isInteger(amount)) return null;
    if (amount < 1 || amount > 5) return null;
    if (amount > state.remaining) return null;

    return {
      remaining: state.remaining - amount,
      nextPlayer: playerIndex === 0 ? 1 : 0,
    };
  }
}

export class Add1To3Ability extends SpecialAbility {
  constructor() {
    super("add1To3");
  }

  apply(state: NimCoreState, playerIndex: number, amount?: number): NimCoreState | null {
    if (amount === undefined || amount === null) return null;
    if (!Number.isInteger(amount)) return null;
    if (amount < 1 || amount > 3) return null;

    return {
      remaining: state.remaining + amount,
      nextPlayer: playerIndex === 0 ? 1 : 0,
    };
  }
}

export class PassTurnAbility extends SpecialAbility {
  constructor() {
    super("passTurn");
  }

  apply(state: NimCoreState, playerIndex: number): NimCoreState | null {
    return {
      remaining: state.remaining,
      nextPlayer: playerIndex === 0 ? 1 : 0,
    };
  }
}

/**
 * Helper to construct a concrete ability instance from its shared type.
 * This keeps the mapping logic in one place.
 */
export function createAbility(type: NimSpecialAbilityType): SpecialAbility {
  switch (type) {
    case "removeUpTo5":
      return new RemoveUpTo5Ability();
    case "add1To3":
      return new Add1To3Ability();
    case "passTurn":
      return new PassTurnAbility();
    default: {
      // Exhaustiveness guard; if typings are correct we should never get here.
      // Returning PassTurnAbility as a safe fallback.
      return new PassTurnAbility();
    }
  }
}
