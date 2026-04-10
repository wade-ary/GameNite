import type { PushYourLuckMove, PushYourLuckView } from "@gamenite/shared";
import type { GameProps, PushYourLuckTimerProps } from "../util/types.ts";
import useLoginContext from "../hooks/useLoginContext.ts";

/** Label for a roster row before final scores are shown to everyone. */
function rowStatus(view: PushYourLuckView, index: number): "Rolling" | "Done" {
  return view.locked[index] ? "Done" : "Rolling";
}

export default function PushYourLuckGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
  timer,
}: GameProps<PushYourLuckView, PushYourLuckMove> & { timer?: PushYourLuckTimerProps }) {
  const { user } = useLoginContext();
  const iAmPlaying = userPlayerIndex >= 0;
  const myTurn = iAmPlaying && !view.locked[userPlayerIndex] && !view.finished;

  return (
    <div className="content spacedSection">
      <div>
        Roll or sit privately — you only see your own score. Everyone appears as{" "}
        <strong>Rolling</strong> or <strong>Done</strong>. You have 60 seconds; when time runs out,
        the highest score wins (ties → no winner). When the round ends, the result is posted in
        chat.
      </div>

      <ul>
        {players.map((player, index) => {
          const mine = index === userPlayerIndex;
          const finalScores = view.finished ? view.finalScores : null;
          return (
            <li key={player.username}>
              {player.display}: {rowStatus(view, index)}
              {finalScores ? (
                finalScores[index] === 0 ? (
                  <> — Busted</>
                ) : (
                  <> — score: {finalScores[index]}</>
                )
              ) : (
                mine &&
                view.myScore !== null && (
                  <>
                    {" "}
                    — your score: {view.myScore}
                    {view.myLastRoll !== null && ` (last roll: ${view.myLastRoll})`}
                  </>
                )
              )}
            </li>
          );
        })}
      </ul>

      {view.finished && view.outcome && (
        <div className="spacedSection">
          {view.outcome.kind === "winner" ? (
            <strong>
              {players[view.outcome.winnerIndex].username === user.username
                ? "You win!"
                : `${players[view.outcome.winnerIndex].display} wins!`}
            </strong>
          ) : (
            <strong>NO WINNERS</strong>
          )}
        </div>
      )}

      <hr />

      {myTurn && (
        <div className="spacedSection">
          {timer && timer.timeRemainingMs !== null && (
            <div
              className="spacedSection"
              style={{
                fontSize: "1.1rem",
                fontWeight: 700,
                color: timer.timerWarning ? "#7f1d1d" : "#111827",
                textTransform: timer.timerWarning ? "uppercase" : "none",
                letterSpacing: timer.timerWarning ? "0.02em" : undefined,
              }}
            >
              {timer.timerWarning ? (
                <>
                  TIME REMAINING: {Math.ceil(timer.timeRemainingMs / 1000)} SECONDS!!!
                </>
              ) : (
                <>Time remaining: {Math.ceil(timer.timeRemainingMs / 1000)}s</>
              )}
            </div>
          )}
          <button
            type="button"
            className="primary narrow"
            onClick={() => makeMove({ type: "roll" })}
          >
            Roll
          </button>{" "}
          <button
            type="button"
            className="primary narrow"
            onClick={() => makeMove({ type: "sit" })}
          >
            Sit
          </button>
        </div>
      )}

      {!view.finished && iAmPlaying && !myTurn && <>You are finished — waiting for others...</>}

      {!view.finished && !iAmPlaying && <p className="smallAndGray">Spectating</p>}
    </div>
  );
}
