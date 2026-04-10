import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computePushYourLuckOutcome,
  computePushYourLuckTimeoutOutcome,
  pushYourLuckLogic,
} from "../../src/games/pushYourLuck/pushYourLuck.ts";

describe(`Push Your Luck's start() logic`, () => {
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

describe(`Push Your Luck's update() logic`, () => {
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

  it("rejects invalid move payloads", () => {
    const state = {
      scores: [0, 0],
      locked: [false, false],
      busted: [false, false],
      lastRoll: [null, null],
    };
    expect(pushYourLuckLogic.update(state, { type: "dance" } as never, 0)).toBeNull();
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

  it("roll of 6 adds to score", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    const state = {
      scores: [1, 0, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [null, null, null],
    };
    expect(pushYourLuckLogic.update(state, { type: "roll" }, 0)).toStrictEqual({
      scores: [7, 0, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [6, null, null],
    });
  });

  it("only updates the current player's lastRoll", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const state = {
      scores: [0, 0, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [2, 3, 4],
    };
    expect(pushYourLuckLogic.update(state, { type: "roll" }, 1)).toStrictEqual({
      scores: [0, 4, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [2, 4, 4],
    });
  });

  it("does not mutate the input state", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const state = {
      scores: [2, 0, 0],
      locked: [false, false, false],
      busted: [false, false, false],
      lastRoll: [null, null, null],
    };
    const snapshot = JSON.parse(JSON.stringify(state));
    pushYourLuckLogic.update(state, { type: "roll" }, 0);
    expect(state).toStrictEqual(snapshot);
  });
});

describe(`Push Your Luck's isDone() logic`, () => {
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

describe(`Push Your Luck's viewAs() outcome`, () => {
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

  it("includes final scores and player index when finished", () => {
    const view = pushYourLuckLogic.viewAs(doneState, 1);
    expect(view.finalScores).toStrictEqual([2, 9, 0]);
    expect(view.myPlayerIndex).toBe(1);
  });

  it("returns a copy of locked flags", () => {
    const view = pushYourLuckLogic.viewAs(doneState, 0);
    expect(view.locked).toStrictEqual([true, true, true]);
    expect(view.locked).not.toBe(doneState.locked);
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

  it("does not expose final scores or outcome before finished", () => {
    const view = pushYourLuckLogic.viewAs(
      {
        scores: [3, 2, 0],
        locked: [true, false, true],
        busted: [false, false, true],
        lastRoll: [3, null, 1],
      },
      1,
    );
    expect(view.finished).toBe(false);
    expect(view.finalScores).toBeNull();
    expect(view.outcome).toBeNull();
  });

  it("uses timeout outcome when endedByTimeout is true", () => {
    const view = pushYourLuckLogic.viewAs(
      {
        scores: [2, 2, 3],
        locked: [true, true, true],
        busted: [false, false, false],
        lastRoll: [2, 2, 3],
        endedByTimeout: true,
      },
      -1,
    );
    expect(view.outcome).toStrictEqual({ kind: "winner", winnerIndex: 2 });
  });
});

describe(`Push Your Luck's computePushYourLuckTimeoutOutcome()`, () => {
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

  it("no winners when scores are empty", () => {
    expect(
      computePushYourLuckTimeoutOutcome({
        scores: [],
        locked: [],
        busted: [],
        lastRoll: [],
      }),
    ).toStrictEqual({ kind: "noWinners" });
  });
});

describe(`Push Your Luck's computePushYourLuckOutcome()`, () => {
  it("ignores zero scores and chooses unique positive winner", () => {
    expect(
      computePushYourLuckOutcome({
        scores: [0, 4, 0],
        locked: [true, true, true],
        busted: [true, false, true],
        lastRoll: [1, 4, 1],
      }),
    ).toStrictEqual({ kind: "winner", winnerIndex: 1 });
  });

  it("no winners when all scores are zero", () => {
    expect(
      computePushYourLuckOutcome({
        scores: [0, 0],
        locked: [true, true],
        busted: [true, true],
        lastRoll: [1, 1],
      }),
    ).toStrictEqual({ kind: "noWinners" });
  });

  it("no winner on tie among positive scores", () => {
    expect(
      computePushYourLuckOutcome({
        scores: [3, 3, 1],
        locked: [true, true, true],
        busted: [false, false, false],
        lastRoll: [3, 3, 1],
      }),
    ).toStrictEqual({ kind: "noWinners" });
  });
});

describe(`Push Your Luck's tagView()`, () => {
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

describe(`Push Your Luck's describeMove()`, () => {
  it("describes sit move", () => {
    const prev = {
      scores: [5, 0],
      locked: [false, false],
      busted: [false, false],
      lastRoll: [null, null],
    };
    const next = {
      scores: [5, 0],
      locked: [true, false],
      busted: [false, false],
      lastRoll: [null, null],
    };
    expect(pushYourLuckLogic.describeMove(prev, next, { type: "sit" }, 0)).toBe(
      " sat with 5 points",
    );
  });

  it("describes roll when lastRoll is null", () => {
    const prev = {
      scores: [0, 0],
      locked: [false, false],
      busted: [false, false],
      lastRoll: [null, null],
    };
    const next = {
      scores: [0, 0],
      locked: [false, false],
      busted: [false, false],
      lastRoll: [null, null],
    };
    expect(pushYourLuckLogic.describeMove(prev, next, { type: "roll" }, 0)).toBe(" rolled");
  });

  it("describes roll 1 as bust", () => {
    const prev = {
      scores: [3, 0],
      locked: [false, false],
      busted: [false, false],
      lastRoll: [null, null],
    };
    const next = {
      scores: [0, 0],
      locked: [true, false],
      busted: [true, false],
      lastRoll: [1, null],
    };
    expect(pushYourLuckLogic.describeMove(prev, next, { type: "roll" }, 0)).toBe(
      " rolled 1 — bust!",
    );
  });

  it("describes roll with updated score", () => {
    const prev = {
      scores: [2, 0],
      locked: [false, false],
      busted: [false, false],
      lastRoll: [null, null],
    };
    const next = {
      scores: [6, 0],
      locked: [false, false],
      busted: [false, false],
      lastRoll: [4, null],
    };
    expect(pushYourLuckLogic.describeMove(prev, next, { type: "roll" }, 0)).toBe(
      " rolled 4 (score 6)",
    );
  });
});
