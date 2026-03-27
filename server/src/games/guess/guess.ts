import {
  zGuessMove,
  MAX_GUESSES,
  type GuessView,
  type GuessState,
  type UnfinishedGuesView,
} from "@gamenite/shared";
import { GameService } from "../gameServiceManager.ts";
import { type GameLogic } from "../gameLogic.ts";

function allDone(guesses: number[][]): boolean {
  return guesses.every((pg) => pg.length >= MAX_GUESSES);
}

function someoneGuessedCorrectly(guesses: number[][], secret: number): boolean {
  return guesses.some((pg) => pg.includes(secret));
}

function gameOver(guesses: number[][], secret: number): boolean {
  return allDone(guesses) || someoneGuessedCorrectly(guesses, secret);
}

function withDistance(guesses: number[], secret: number) {
  return guesses.map((g) => ({ guess: g, distance: Math.abs(g - secret) }));
}

/** Qualitative temperature label based on distance */
function temperatureHint(distance: number): string {
  if (distance <= 5) return "On Fire!";
  if (distance <= 15) return "Hot";
  if (distance <= 30) return "Warm";
  if (distance <= 50) return "Cold";
  return "Ice Cold";
}

/** "Too high" / "Too low" / "Correct!" */
function directionWord(guess: number, secret: number): string {
  if (guess > secret) return "Too high";
  if (guess < secret) return "Too low";
  return "Correct!";
}

/** Approximate range bucket string */
function rangeBucket(distance: number): string {
  if (distance === 0) return "Correct!";
  if (distance <= 3) return "within 3";
  if (distance <= 5) return "within 5";
  if (distance <= 10) return "within 10";
  if (distance <= 20) return "within 20";
  if (distance <= 30) return "within 30";
  if (distance <= 50) return "within 50";
  return "more than 50 away";
}

/**
 * Build a hint string whose precision depends on the guess number (1-indexed).
 *  - Guess 1: temperature only         ("Warm")
 *  - Guess 2: direction + temperature  ("Too high — Hot")
 *  - Guess 3+: direction + range bucket ("Too low — within 10")
 */
function buildHint(guess: number, secret: number, guessNumber: number): string {
  const distance = Math.abs(guess - secret);
  if (distance === 0) return "Correct!";

  if (guessNumber === 1) {
    return temperatureHint(distance);
  }
  if (guessNumber === 2) {
    return `${directionWord(guess, secret)} — ${temperatureHint(distance)}`;
  }
  // Guess 3+
  return `${directionWord(guess, secret)} — ${rangeBucket(distance)}`;
}

export const guessLogic: GameLogic<GuessState, GuessView> = {
  minPlayers: 2,
  maxPlayers: null,
  start: (numPlayers) => ({
    secret: Math.round(Math.random() * 99) + 1,
    guesses: Array.from({ length: numPlayers }, () => []),
  }),
  update: ({ secret, guesses: oldGuesses }, payload, playerIndex) => {
    const move = zGuessMove.safeParse(payload);
    if (move.error) return null;
    if (oldGuesses[playerIndex].length >= MAX_GUESSES) return null;
    const newGuesses = oldGuesses.map((g, i) => (i === playerIndex ? [...g, move.data] : [...g]));
    return { secret, guesses: newGuesses };
  },
  isDone: ({ secret, guesses }) => gameOver(guesses, secret),
  viewAs: ({ secret, guesses }, playerIndex) => {
    if (gameOver(guesses, secret)) {
      return {
        finished: true,
        secret,
        allGuesses: guesses.map((pg) => withDistance(pg, secret)),
        maxGuesses: MAX_GUESSES,
      };
    }
    const myGuessesRaw = playerIndex >= 0 ? guesses[playerIndex] : [];
    const view: UnfinishedGuesView = {
      finished: false,
      guessCounts: guesses.map((pg) => pg.length),
      myGuesses: myGuessesRaw.map((g, i) => ({
        guess: g,
        hint: buildHint(g, secret, i + 1),
      })),
      maxGuesses: MAX_GUESSES,
    };
    return view;
  },
  tagView: (view) => ({ type: "guess", view }),
  describeMove: (_prevState, newState, payload) => {
    const move = zGuessMove.parse(payload);
    if (gameOver(newState.guesses, newState.secret)) {
      return ` guessed ${move} — the secret was ${newState.secret}!`;
    }
    // Find the guess number for this move (length of the player's guess array after the move)
    const playerGuesses = newState.guesses.find((pg) => pg[pg.length - 1] === move);
    const guessNumber = playerGuesses ? playerGuesses.length : 1;
    const hint = buildHint(move, newState.secret, guessNumber);
    return ` guessed ${move} (${hint})`;
  },
};

export const guessGameService = new GameService<GuessState, GuessView>(guessLogic);
