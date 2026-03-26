import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computePushYourLuckTimeoutOutcome,
  pushYourLuckLogic,
} from "../../src/games/pushYourLuck/pushYourLuck.ts";

describe("Push Your Luck start()", () => {
  it("initializes scores and unlocks for each player", () => {
    const s = pushYourLuckLogic.start(3);
    expect(s).toStrictEqual({
      scores: [0, 0, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [null, null, null],
    });
  });
});

describe("Push Your Luck update()", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects moves when locked", () => {
    const state = {
      scores: [5, 0, 0],
      locked: [true, false, false],
      busted: [false, false, false],
      lastRoll: [null, null, null],
    };
    expect(pushYourLuckLogic.update(state, { type: "roll" }, 0)).toBeNull();
  });

  it("sit locks the player without changing score", () => {
    const state = {
      scores: [7, 0, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [4, null, null],
    };
    expect(pushYourLuckLogic.update(state, { type: "sit" }, 0)).toStrictEqual({
      scores: [7, 0, 0],
      locked: [true, false, false],
      busted: [false, false, false],
      lastRoll: [4, null, null],
    });
  });

  it("roll of 1 busts", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const state = {
      scores: [6, 0, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [null, null, null],
    };
    expect(pushYourLuckLogic.update(state, { type: "roll" }, 0)).toStrictEqual({
      scores: [0, 0, 0],
      locked: [true, false, false],
      busted: [true, false, false],
      lastRoll: [1, null, null],
    });
  });

  it("roll of 4 adds to score", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const state = {
      scores: [2, 0, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [null, null, null],
    };
    expect(pushYourLuckLogic.update(state, { type: "roll" }, 0)).toStrictEqual({
      scores: [6, 0, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [4, null, null],
    });
  });
});

describe("Push Your Luck isDone()", () => {
  it("is done when everyone is locked", () => {
    expect(
      pushYourLuckLogic.isDone({
        scores: [3, 5, 0],
        locked: [true, true, true],
        busted: [false, false, true],
        lastRoll: [3, 2, 1],
      }),
    ).toBe(true);
  });

  it("is not done if anyone is still rolling", () => {
    expect(
      pushYourLuckLogic.isDone({
        scores: [3, 5, 0],
        locked: [true, false, true],
        busted: [false, false, true],
        lastRoll: [3, null, 1],
      }),
    ).toBe(false);
  });
});

describe("Push Your Luck viewAs() outcome", () => {
  const doneState = {
    scores: [2, 9, 0],
    locked: [true, true, true],
    busted: [false, false, true],
    lastRoll: [2, 3, 1],
  };

  it("picks a unique high scorer", () => {
    const view = pushYourLuckLogic.viewAs(doneState, 0);
    expect(view.finished).toBe(true);
    expect(view.outcome).toStrictEqual({ kind: "winner", winnerIndex: 1 });
  });

  it("only exposes the viewer's own score", () => {
    expect(pushYourLuckLogic.viewAs(doneState, 0).myScore).toBe(2);
    expect(pushYourLuckLogic.viewAs(doneState, 0).myLastRoll).toBe(2);
    expect(pushYourLuckLogic.viewAs(doneState, 1).myScore).toBe(9);
    expect(pushYourLuckLogic.viewAs(doneState, -1).myScore).toBeNull();
  });

  it("reports no winners on a tie for first among positive scores", () => {
    const view = pushYourLuckLogic.viewAs(
      {
        scores: [5, 5, 0],
        locked: [true, true, true],
        busted: [false, false, true],
        lastRoll: [null, null, 1],
      },
      -1,
    );
    expect(view.outcome).toStrictEqual({ kind: "noWinners" });
  });

  it("reports no winners when everyone is at 0", () => {
    const view = pushYourLuckLogic.viewAs(
      {
        scores: [0, 0, 0],
        locked: [true, true, true],
        busted: [true, false, true],
        lastRoll: [1, null, 1],
      },
      0,
    );
    expect(view.outcome).toStrictEqual({ kind: "noWinners" });
  });
});

describe("computePushYourLuckTimeoutOutcome()", () => {
  it("picks sole highest score including zero", () => {
    expect(
      computePushYourLuckTimeoutOutcome({
        scores: [0, 3, 3, 5],
        locked: [true, true, true, true],
        busted: [false, false, false, false],
        lastRoll: [null, null, null, null],
      }),
    ).toStrictEqual({ kind: "winner", winnerIndex: 3 });
  });

  it("no winner on tie for highest", () => {
    expect(
      computePushYourLuckTimeoutOutcome({
        scores: [4, 4, 1],
        locked: [true, true, true],
        busted: [false, false, false],
        lastRoll: [null, null, null],
      }),
    ).toStrictEqual({ kind: "noWinners" });
  });

  it("all zeros is a tie", () => {
    expect(
      computePushYourLuckTimeoutOutcome({
        scores: [0, 0],
        locked: [true, true],
        busted: [true, true],
        lastRoll: [1, 1],
      }),
    ).toStrictEqual({ kind: "noWinners" });
  });
});

describe("Push Your Luck tagView()", () => {
  it("tags the view", () => {
    const view = pushYourLuckLogic.viewAs(
      {
        scores: [1, 0],
        locked: [true, true],
        busted: [false, true],
        lastRoll: [1, 1],
      },
      0,
    );
    expect(pushYourLuckLogic.tagView(view)).toStrictEqual({ type: "pushYourLuck", view });
  });
});

