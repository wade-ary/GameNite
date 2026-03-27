import { z, ZodNumber } from "zod";

export const MAX_GUESSES = 5;

/**
 * The internal state of the guessing game is the secret number and
 * each player's list of guesses (up to MAX_GUESSES each).
 */
export interface GuessState {
  secret: number;
  guesses: number[][]; // guesses[playerIndex] = array of that player's guesses
}

/**
 * Before a game has finished, each player can see:
 * - how many guesses each player has made
 * - their own guesses with tiered hints (not exact distances)
 */
export type UnfinishedGuesView = {
  finished: false;
  guessCounts: number[]; // how many guesses each player has made
  myGuesses: { guess: number; hint: string }[];
  maxGuesses: number;
};

/**
 * After a game has finished, the secret and everyone's guesses are all
 * visible to everyone.
 */
export type FinishedGuessView = {
  finished: true;
  secret: number;
  allGuesses: { guess: number; distance: number }[][]; // allGuesses[playerIndex]
  maxGuesses: number;
};

/**
 * The player's view of a guessing game depends on whether the game has
 * finished (whether all players have used all guesses) or not.
 */
export type GuessView = UnfinishedGuesView | FinishedGuessView;

/**
 * A move in the guessing game is an integer between 1 and 100.
 * Players can guess up to MAX_GUESSES times.
 */
export type GuessMove = z.infer<typeof zGuessMove>;
export const zGuessMove: ZodNumber = z.int().gte(1).lte(100);
