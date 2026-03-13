import type { GuessMove, GuessView } from "@gamenite/shared";
import type { GameProps } from "../util/types.ts";
import { useState } from "react";

export default function GuessGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<GuessView, GuessMove>) {
  const [guess, setGuess] = useState(50);

  /** Check if a player has the best (closest) final guess */
  function isBestGuess(playerIndex: number) {
    if (!view.finished) return false;
    const playerGuesses = view.allGuesses[playerIndex];
    const lastGuess = playerGuesses[playerGuesses.length - 1];
    for (const otherPlayerGuesses of view.allGuesses) {
      const otherLast = otherPlayerGuesses[otherPlayerGuesses.length - 1];
      if (otherLast.distance < lastGuess.distance) {
        return false;
      }
    }
    return true;
  }

  const playerDone =
    view.finished || (!view.finished && view.guessCounts[userPlayerIndex] >= view.maxGuesses);

  return (
    <div className="content spacedSection">
      <div>
        Guess a number between 1 and 100. You get {view.maxGuesses} guesses — after each guess
        you&apos;ll see how far away you are. Your final guess determines the winner!
      </div>

      {/* Show player statuses */}
      <ul>
        {view.finished
          ? view.allGuesses.map((pg, index) => {
              const lastGuess = pg[pg.length - 1];
              return (
                <li key={index}>
                  {players[index].display}: guesses were{" "}
                  {pg.map((g) => `${g.guess} (${g.distance} away)`).join(", ")}
                  {" — final distance: "}
                  {lastGuess.distance}
                  {isBestGuess(index) && " 👑"}
                </li>
              );
            })
          : players.map((player, index) => (
              <li key={index}>
                {index === userPlayerIndex
                  ? `You: ${view.guessCounts[index]}/${view.maxGuesses} guesses`
                  : `${player.display}: ${view.guessCounts[index]}/${view.maxGuesses} guesses`}
              </li>
            ))}
      </ul>

      {/* Show own guesses with distances during the game */}
      {!view.finished && view.myGuesses.length > 0 && (
        <div>
          <strong>Your guesses:</strong>
          <ul>
            {view.myGuesses.map((g, i) => (
              <li key={i}>
                Guess {i + 1}: {g.guess} — {g.distance} away
              </li>
            ))}
          </ul>
        </div>
      )}

      <hr />
      {view.finished && `Game over! The secret was ${view.secret}`}
      {!view.finished &&
        userPlayerIndex >= 0 &&
        (playerDone ? (
          <>Waiting for other players...</>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              makeMove(guess);
            }}
          >
            <div>
              Guess {view.guessCounts[userPlayerIndex] + 1} of {view.maxGuesses}
            </div>
            <input
              type="range"
              value={guess}
              min={1}
              max={100}
              step={1}
              onChange={(e) => setGuess(parseInt(e.target.value))}
            />
            <div>Ready to guess {guess}?</div>
            <button className="primary narrow">Submit Guess</button>
          </form>
        ))}
    </div>
  );
}
