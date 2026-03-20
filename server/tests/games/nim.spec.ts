import { describe, expect, it } from "vitest";
import { nimLogic } from "../../src/games/nim/nim.ts";

describe(`Nim's start() logic`, () => {
  it("Should always start a 2 player game with player 0, and should set START_NIM_OBJECTS to 21", () => {
    const start = nimLogic.start(2);
    expect(start.remaining).toBe(21);
    expect(start.nextPlayer).toBe(0);
    expect(start.abilities).toHaveLength(2);
    start.abilities.forEach((ability) => {
      expect(["removeUpTo5", "add1To3", "passTurn"]).toContain(ability);
    });
    expect(start.abilityUsed).toStrictEqual([false, false]);
  });
});

describe(`Nim's update() logic`, () => {
  const baseState = {
    remaining: 4,
    nextPlayer: 0,
    abilities: ["removeUpTo5", "add1To3"],
    abilityUsed: [false, false],
  } as const;

  it("Should reject a poorly-typed move", () => {
    expect(nimLogic.update(baseState, null, 0)).toBeNull();
  });
  it("Should reject moves that are out of the range 1 to 3", () => {
    expect(nimLogic.update(baseState, 0, 0)).toBeNull();
    expect(nimLogic.update(baseState, 4, 0)).toBeNull();
    expect(nimLogic.update(baseState, { kind: "normal", take: 4 }, 0)).toBeNull();
  });
  it("Should reject moves that take more pieces than are still remaining", () => {
    const state2 = { ...baseState, remaining: 2 };
    const state1 = { ...baseState, remaining: 1 };
    const state0 = { ...baseState, remaining: 0 };
    expect(nimLogic.update(state2, 3, 0)).toBeNull();
    expect(nimLogic.update(state1, 2, 0)).toBeNull();
    expect(nimLogic.update(state0, 1, 0)).toBeNull();
  });
  it("Should reject the wrong player moving", () => {
    expect(nimLogic.update({ ...baseState, nextPlayer: 1 }, 2, 0)).toBeNull();
  });
  it("Should allow all the remaining pieces to be taken", () => {
    const state3 = { ...baseState, remaining: 3 };
    const state2 = { ...baseState, remaining: 2 };
    const state1 = { ...baseState, remaining: 1 };
    expect(nimLogic.update(state3, 3, 0)).toStrictEqual({
      remaining: 0,
      nextPlayer: 1,
      abilities: baseState.abilities,
      abilityUsed: baseState.abilityUsed,
    });
    expect(nimLogic.update(state2, 2, 0)).toStrictEqual({
      remaining: 0,
      nextPlayer: 1,
      abilities: baseState.abilities,
      abilityUsed: baseState.abilityUsed,
    });
    expect(nimLogic.update(state1, 1, 0)).toStrictEqual({
      remaining: 0,
      nextPlayer: 1,
      abilities: baseState.abilities,
      abilityUsed: baseState.abilityUsed,
    });
  });
  it("Should allow fewer than all the remaining pieces to be taken", () => {
    const state = { ...baseState, remaining: 15, nextPlayer: 1 };
    expect(nimLogic.update(state, 3, 1)).toStrictEqual({
      remaining: 12,
      nextPlayer: 0,
      abilities: baseState.abilities,
      abilityUsed: baseState.abilityUsed,
    });
  });
  it("Should accept the explicit normal move variant", () => {
    expect(nimLogic.update(baseState, { kind: "normal", take: 2 }, 0)).toStrictEqual({
      remaining: 2,
      nextPlayer: 1,
      abilities: baseState.abilities,
      abilityUsed: baseState.abilityUsed,
    });
  });
  it("Should reject ability moves if the player already used their ability", () => {
    const state = { ...baseState, abilityUsed: [true, false] as [boolean, boolean] };
    expect(
      nimLogic.update(state, { kind: "ability", ability: "removeUpTo5", amount: 2 }, 0),
    ).toBeNull();
  });
  it("Should reject ability moves that do not match the player's assigned ability", () => {
    expect(
      nimLogic.update(baseState, { kind: "ability", ability: "passTurn" }, 0),
    ).toBeNull();
  });
  it("Should apply removeUpTo5 ability and mark it used", () => {
    const state = { ...baseState, remaining: 6, abilities: ["removeUpTo5", "passTurn"] } as const;
    expect(
      nimLogic.update(state, { kind: "ability", ability: "removeUpTo5", amount: 5 }, 0),
    ).toStrictEqual({
      remaining: 1,
      nextPlayer: 1,
      abilities: state.abilities,
      abilityUsed: [true, false],
    });
  });
  it("Should apply add1To3 ability and mark it used", () => {
    const state = { ...baseState, abilities: ["add1To3", "passTurn"] } as const;
    expect(
      nimLogic.update(state, { kind: "ability", ability: "add1To3", amount: 2 }, 0),
    ).toStrictEqual({
      remaining: 6,
      nextPlayer: 1,
      abilities: state.abilities,
      abilityUsed: [true, false],
    });
  });
  it("Should apply passTurn ability without changing the pile", () => {
    const state = { ...baseState, nextPlayer: 1, abilities: ["removeUpTo5", "passTurn"] } as const;
    expect(nimLogic.update(state, { kind: "ability", ability: "passTurn" }, 1)).toStrictEqual({
      remaining: 4,
      nextPlayer: 0,
      abilities: state.abilities,
      abilityUsed: [false, true],
    });
  });
  it("Should require an amount for abilities that change the pile", () => {
    const state = { ...baseState, abilities: ["removeUpTo5", "passTurn"] } as const;
    expect(nimLogic.update(state, { kind: "ability", ability: "removeUpTo5" }, 0)).toBeNull();
    const stateAdd = { ...baseState, abilities: ["add1To3", "passTurn"] } as const;
    expect(nimLogic.update(stateAdd, { kind: "ability", ability: "add1To3" }, 0)).toBeNull();
  });
});

describe(`Nim's isDone() logic`, () => {
  it("Should say that only a game with no objects left is done", () => {
    const baseState = {
      remaining: 0,
      nextPlayer: 0,
      abilities: ["removeUpTo5", "add1To3"],
      abilityUsed: [false, false],
    } as const;
    expect(nimLogic.isDone(baseState)).toBe(true);
    expect(nimLogic.isDone({ ...baseState, remaining: 15 })).toBe(false);
  });
});

describe(`Nim's viewAs() logic`, () => {
  it("Should hide all abilities for anonymous viewers", () => {
    const state = {
      remaining: 3,
      nextPlayer: 0,
      abilities: ["removeUpTo5", "passTurn"],
      abilityUsed: [true, false],
    } as const;
    expect(nimLogic.viewAs(state, -1)).toStrictEqual({
      remaining: 3,
      nextPlayer: 0,
      myAbility: null,
      myAbilityUsed: false,
      opponentAbilityUsed: false,
    });
  });
  it("Should show only the current player's ability and usage flags", () => {
    const state = {
      remaining: 3,
      nextPlayer: 0,
      abilities: ["removeUpTo5", "passTurn"],
      abilityUsed: [true, false],
    } as const;
    expect(nimLogic.viewAs(state, 0)).toStrictEqual({
      remaining: 3,
      nextPlayer: 0,
      myAbility: "removeUpTo5",
      myAbilityUsed: true,
      opponentAbilityUsed: false,
    });
    expect(nimLogic.viewAs(state, 1)).toStrictEqual({
      remaining: 3,
      nextPlayer: 0,
      myAbility: "passTurn",
      myAbilityUsed: false,
      opponentAbilityUsed: true,
    });
  });
});

describe(`Nim's tagView() logic`, () => {
  it("Should appropriately tag the view", () => {
    expect(
      nimLogic.tagView({
        remaining: 3,
        nextPlayer: 0,
        myAbility: null,
        myAbilityUsed: false,
        opponentAbilityUsed: false,
      }),
    ).toStrictEqual({
      type: "nim",
      view: {
        remaining: 3,
        nextPlayer: 0,
        myAbility: null,
        myAbilityUsed: false,
        opponentAbilityUsed: false,
      },
    });
  });
});
