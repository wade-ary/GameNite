import type { NimState } from "@gamenite/shared";

export type SpecialAbilityType = "removeUpTo5" | "add1To3" | "passTurn";

export abstract class SpecialAbility {
  readonly type: SpecialAbilityType;

  protected constructor(type: SpecialAbilityType) {
    this.type = type;
  }

  abstract apply(state: NimState, playerIndex: number, amount?: number): NimState | null;
}

export class RemoveUpTo5Ability extends SpecialAbility {
  constructor() {
    super("removeUpTo5");
  }

  apply(state: NimState, playerIndex: number, amount?: number): NimState | null {
    if (amount == null) return null;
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

  apply(state: NimState, playerIndex: number, amount?: number): NimState | null {
    if (amount == null) return null;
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

  apply(state: NimState, playerIndex: number): NimState | null {
    return {
      remaining: state.remaining,
      nextPlayer: playerIndex === 0 ? 1 : 0,
    };
  }
}

