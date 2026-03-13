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

function withDistance(guesses: number[], secret: number) {
  return guesses.map((g) => ({ guess: g, distance: Math.abs(g - secret) }));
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
  isDone: ({ guesses }) => allDone(guesses),
  viewAs: ({ secret, guesses }, playerIndex) => {
    if (allDone(guesses)) {
      return {
        finished: true,
        secret,
        allGuesses: guesses.map((pg) => withDistance(pg, secret)),
        maxGuesses: MAX_GUESSES,
      };
    }
    const view: UnfinishedGuesView = {
      finished: false,
      guessCounts: guesses.map((pg) => pg.length),
      myGuesses: playerIndex >= 0 ? withDistance(guesses[playerIndex], secret) : [],
      maxGuesses: MAX_GUESSES,
    };
    return view;
  },
  tagView: (view) => ({ type: "guess", view }),
  describeMove: (_prevState, newState, payload) => {
    const move = zGuessMove.parse(payload);
    if (allDone(newState.guesses)) {
      return ` guessed ${move} — the secret was ${newState.secret}!`;
    }
    const distance = Math.abs(move - newState.secret);
    return ` guessed ${move} (${distance} away)`;
  },
};

export const guessGameService = new GameService<GuessState, GuessView>(guessLogic);
