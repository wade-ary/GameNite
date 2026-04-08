import "./GuessGame.css";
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

  function guessCountForPlayer(playerIndex: number) {
    return view.finished
      ? (view.allGuesses[playerIndex]?.length ?? 0)
      : (view.guessCounts[playerIndex] ?? 0);
  }

  const playerDone = view.finished || guessCountForPlayer(userPlayerIndex) >= view.maxGuesses;

  return (
    <div className="guessGame">
      {/* ── Player progress ── */}
      <div className="guessPlayers">
        {players.map((player, index) => (
          <div key={index} className={`guessPlayerRow ${index === userPlayerIndex ? "me" : ""}`}>
            <span className="guessPlayerName">
              {index === userPlayerIndex ? "You" : player.display}
            </span>
            <div className="guessProgress" aria-hidden="true">
              {Array.from({ length: view.maxGuesses }).map((_, i) => (
                <span
                  key={i}
                  className={`guessDot ${i < guessCountForPlayer(index) ? "guessDot--used" : ""}`}
                />
              ))}
            </div>
            <span className="guessCountLabel">
              {guessCountForPlayer(index)}/{view.maxGuesses}
            </span>
          </div>
        ))}
      </div>

      {/* ── Your guess history ── */}
      {!view.finished && view.myGuesses.length > 0 && (
        <div className="guessHistory">
          {view.myGuesses.map((g, i) => (
            <div key={i} className="guessHistoryItem">
              <span className="guessHistoryNum">{g.guess}</span>
              <span className="guessHistoryHint">{g.hint}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Game over results ── */}
      {view.finished && (
        <div className="guessResult">
          <div className="guessSecret">Secret number: {view.secret}</div>
          {view.allGuesses.map((pg, index) => {
            const lastGuess = pg[pg.length - 1];
            const best = isBestGuess(index);
            return (
              <div key={index} className={`guessResultRow ${best ? "winner" : ""}`}>
                {best && <span className="guessCrown">👑</span>}
                <span>
                  {players[index].display}
                  {index === userPlayerIndex ? " (you)" : ""}
                </span>
                <span>
                  — final guess: {lastGuess.guess} ({lastGuess.distance} away)
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Guess input ── */}
      {!view.finished &&
        userPlayerIndex >= 0 &&
        (playerDone ? (
          <p className="guessWaiting">Waiting for other players...</p>
        ) : (
          <div className="guessInputArea">
            <div className="guessSliderRow">
              <div className="guessCurrentValue">{guess}</div>
              <input
                className="guessSlider"
                type="range"
                value={guess}
                min={1}
                max={100}
                step={1}
                onChange={(e) => setGuess(parseInt(e.target.value))}
              />
            </div>
            <div>
              <button className="primary narrow" onClick={() => makeMove(guess)}>
                Submit guess {view.guessCounts[userPlayerIndex] + 1} of {view.maxGuesses}
              </button>
            </div>
          </div>
        ))}
    </div>
  );
}
