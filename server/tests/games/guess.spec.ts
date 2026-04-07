import { describe, expect, it } from "vitest";
import { guessLogic } from "../../src/games/guess/guess.ts";
import { MAX_GUESSES } from "@gamenite/shared";

describe(`Guessing game's start() logic`, () => {
  it("Should always start a game with the provided number of players", () => {
    expect(guessLogic.start(2)).toStrictEqual({ secret: expect.anything(), guesses: [[], []] });
    expect(guessLogic.start(4)).toStrictEqual({
      secret: expect.anything(),
      guesses: [[], [], [], []],
    });
  });
});

describe(`Guessing game's update() logic`, () => {
  it("Should reject a poorly-typed move", () => {
    expect(
      guessLogic.update({ secret: expect.anything(), guesses: [[], [], []] }, null, 0),
    ).toBeNull();
  });
  it("Should reject moves that are out of range 1 to 100", () => {
    expect(guessLogic.update({ secret: 44, guesses: [[], [], []] }, 0, 0)).toBeNull();
    expect(guessLogic.update({ secret: 44, guesses: [[], [], []] }, 101, 0)).toBeNull();
  });
  it("Forbids guessing after MAX_GUESSES", () => {
    const fullGuesses = Array.from({ length: MAX_GUESSES }, (_, i) => i + 1);
    expect(guessLogic.update({ secret: 44, guesses: [[], [], fullGuesses] }, 10, 2)).toBeNull();
  });
  it("Should accept in-range moves and append to the correct player's guesses", () => {
    expect(guessLogic.update({ secret: 44, guesses: [[], [], []] }, 10, 0)).toStrictEqual({
      secret: 44,
      guesses: [[10], [], []],
    });
    expect(guessLogic.update({ secret: 44, guesses: [[], [], [90]] }, 20, 1)).toStrictEqual({
      secret: 44,
      guesses: [[], [20], [90]],
    });
    expect(guessLogic.update({ secret: 44, guesses: [[99], [98], []] }, 20, 2)).toStrictEqual({
      secret: 44,
      guesses: [[99], [98], [20]],
    });
  });
});

describe(`Guessing game's isDone() logic`, () => {
  it("Should only claim to be done if everyone has used all guesses", () => {
    const full = Array.from({ length: MAX_GUESSES }, (_, i) => i + 1);
    expect(guessLogic.isDone({ secret: 44, guesses: [[], [], []] })).toBe(false);
    expect(guessLogic.isDone({ secret: 44, guesses: [[], [10], []] })).toBe(false);
    expect(guessLogic.isDone({ secret: 44, guesses: [[30], [], []] })).toBe(false);
    expect(guessLogic.isDone({ secret: 44, guesses: [[], full, full] })).toBe(false);
    expect(guessLogic.isDone({ secret: 44, guesses: [full, full, full] })).toBe(true);
  });
});

describe(`Guessing game's viewAs() logic`, () => {
  const full = Array.from({ length: MAX_GUESSES }, (_, i) => i + 10);

  it("Should show guess counts and empty hints for anonymous viewers when unfinished", () => {
    expect(guessLogic.viewAs({ secret: 44, guesses: [[], [], [33]] }, -1)).toStrictEqual({
      finished: false,
      guessCounts: [0, 0, 1],
      myGuesses: [],
      maxGuesses: MAX_GUESSES,
    });
  });

  it("Should reveal everything with distances when finished for anonymous viewers", () => {
    expect(guessLogic.viewAs({ secret: 44, guesses: [full, full, full] }, -1)).toStrictEqual({
      finished: true,
      secret: 44,
      allGuesses: [
        full.map((g) => ({ guess: g, distance: Math.abs(g - 44) })),
        full.map((g) => ({ guess: g, distance: Math.abs(g - 44) })),
        full.map((g) => ({ guess: g, distance: Math.abs(g - 44) })),
      ],
      maxGuesses: MAX_GUESSES,
    });
  });

  it("Should include the current player's guesses with hints (not distances) when unfinished", () => {
    // Player 0 guessed 7 (secret is 44, distance 37) — this is guess #1, so temperature only
    const view = guessLogic.viewAs({ secret: 44, guesses: [[7], [], [33]] }, 0);
    expect(view).toStrictEqual({
      finished: false,
      guessCounts: [1, 0, 1],
      myGuesses: [{ guess: 7, hint: "Cold" }],
      maxGuesses: MAX_GUESSES,
    });
  });

  it("Should give temperature-only hint for the first guess", () => {
    // distance 37 → Cold
    const view = guessLogic.viewAs({ secret: 44, guesses: [[7], []] }, 0);
    expect(view.finished).toBe(false);
    if (!view.finished) {
      expect(view.myGuesses[0].hint).toBe("Cold");
    }
  });

  it("Should give direction + temperature for the second guess", () => {
    // guess 80, secret 44, distance 36 → "Too high — Cold"
    const view = guessLogic.viewAs({ secret: 44, guesses: [[7, 80], []] }, 0);
    expect(view.finished).toBe(false);
    if (!view.finished) {
      expect(view.myGuesses[1].hint).toBe("Too high — Cold");
    }
  });

  it("Should give direction + range bucket for the third guess onward", () => {
    // guess 50, secret 44, distance 6 → "Too high — within 10"
    const view = guessLogic.viewAs({ secret: 44, guesses: [[7, 80, 50], []] }, 0);
    expect(view.finished).toBe(false);
    if (!view.finished) {
      expect(view.myGuesses[2].hint).toBe("Too high — within 10");
    }
  });

  it("Should end the game immediately when a guess is exact", () => {
    const view = guessLogic.viewAs({ secret: 44, guesses: [[44], []] }, 0);
    expect(view.finished).toBe(true);
    if (view.finished) {
      expect(view.secret).toBe(44);
      expect(view.allGuesses[0][0]).toStrictEqual({ guess: 44, distance: 0 });
    }
  });

  it("Should reveal everything when finished for a player", () => {
    expect(guessLogic.viewAs({ secret: 44, guesses: [full, full, full] }, 0)).toStrictEqual({
      finished: true,
      secret: 44,
      allGuesses: [
        full.map((g) => ({ guess: g, distance: Math.abs(g - 44) })),
        full.map((g) => ({ guess: g, distance: Math.abs(g - 44) })),
        full.map((g) => ({ guess: g, distance: Math.abs(g - 44) })),
      ],
      maxGuesses: MAX_GUESSES,
    });
  });
});

describe(`Guessing game's extra hint coverage`, () => {
  it.each([
    { secret: 50, guess: 48, expected: "On Fire!" },
    { secret: 50, guess: 40, expected: "Hot" },
    { secret: 50, guess: 25, expected: "Warm" },
    { secret: 50, guess: 5, expected: "Cold" },
    { secret: 20, guess: 90, expected: "Ice Cold" },
  ])("Should provide a first-guess hint of $expected", ({ secret, guess, expected }) => {
    const view = guessLogic.viewAs({ secret, guesses: [[guess], []] }, 0);
    expect(view.finished).toBe(false);
    if (!view.finished) {
      expect(view.myGuesses[0].hint).toBe(expected);
    }
  });

  it.each([
    { secret: 50, guess: 47, expected: "Too low — within 3" },
    { secret: 50, guess: 45, expected: "Too low — within 5" },
    { secret: 50, guess: 40, expected: "Too low — within 10" },
    { secret: 50, guess: 30, expected: "Too low — within 20" },
    { secret: 50, guess: 20, expected: "Too low — within 30" },
    { secret: 50, guess: 1, expected: "Too low — within 50" },
    { secret: 20, guess: 90, expected: "Too high — more than 50 away" },
  ])("Should provide a third-guess hint of $expected", ({ secret, guess, expected }) => {
    const view = guessLogic.viewAs({ secret, guesses: [[1, 2, guess], []] }, 0);
    expect(view.finished).toBe(false);
    if (!view.finished) {
      expect(view.myGuesses[2].hint).toBe(expected);
    }
  });
});

describe(`Guessing game's describeMove() logic`, () => {
  it("Should describe a winning move by revealing the secret", () => {
    expect(
      guessLogic.describeMove(
        { secret: 44, guesses: [[], []] },
        { secret: 44, guesses: [[44], []] },
        44,
        0,
      ),
    ).toBe(" guessed 44 — the secret was 44!");
  });

  it("Should describe unfinished guesses with directional hints", () => {
    expect(
      guessLogic.describeMove(
        { secret: 50, guesses: [[80], []] },
        { secret: 50, guesses: [[80, 40], []] },
        40,
        0,
      ),
    ).toBe(" guessed 40 (Too low — Hot)");
  });

  it("Should fall back to first-guess hinting if the move is not found", () => {
    expect(
      guessLogic.describeMove(
        { secret: 44, guesses: [[], []] },
        { secret: 44, guesses: [[80], []] },
        1,
        0,
      ),
    ).toBe(" guessed 1 (Cold)");
  });

  it("Should still report an exact payload as Correct! in the fallback path", () => {
    expect(
      guessLogic.describeMove(
        { secret: 44, guesses: [[], []] },
        { secret: 44, guesses: [[80], []] },
        44,
        0,
      ),
    ).toBe(" guessed 44 (Correct!)");
  });
});

describe(`Guessing game's tagView() logic`, () => {
  it("Should appropriately tag the view", () => {
    const full = Array.from({ length: MAX_GUESSES }, (_, i) => i + 1);
    const finishedView = {
      finished: true as const,
      secret: 12,
      allGuesses: [full.map((g) => ({ guess: g, distance: Math.abs(g - 12) }))],
      maxGuesses: MAX_GUESSES,
    };
    expect(guessLogic.tagView(finishedView)).toStrictEqual({
      type: "guess",
      view: finishedView,
    });
  });
});
