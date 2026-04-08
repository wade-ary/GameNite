import "./PushYourLuckGame.css";
import type { PushYourLuckMove, PushYourLuckView } from "@gamenite/shared";
import type { GameProps, PushYourLuckTimerProps } from "../util/types.ts";
import useLoginContext from "../hooks/useLoginContext.ts";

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
  const finalScores = view.finished ? view.finalScores : null;

  return (
    <div className="pylGame">
      {/* ── Player status rows ── */}
      <div className="pylPlayers">
        {players.map((player, index) => {
          const mine = index === userPlayerIndex;
          const status = rowStatus(view, index);
          return (
            <div key={player.username} className={`pylPlayerRow ${mine ? "mine" : ""}`}>
              <span className="pylPlayerName">{mine ? "You" : player.display}</span>
              <span
                className={`pylStatusChip ${status === "Rolling" ? "pylStatusChip--rolling" : "pylStatusChip--done"}`}
              >
                {status}
              </span>
              {finalScores ? (
                finalScores[index] === 0 ? (
                  <span className="pylScore pylBust">Bust</span>
                ) : (
                  <span className="pylScore">{finalScores[index]}</span>
                )
              ) : (
                mine &&
                view.myScore !== null && (
                  <span className="pylScore">
                    {view.myScore}
                    {view.myLastRoll !== null && (
                      <span style={{ fontWeight: 400, color: "#888", fontSize: "0.78rem" }}>
                        {" "}
                        (+{view.myLastRoll})
                      </span>
                    )}
                  </span>
                )
              )}
            </div>
          );
        })}
      </div>

      {/* ── Outcome ── */}
      {view.finished && view.outcome && (
        <div
          className={`pylOutcome ${view.outcome.kind === "noWinners" ? "pylOutcome--noWinner" : ""}`}
        >
          {view.outcome.kind === "winner"
            ? players[view.outcome.winnerIndex].username === user.username
              ? "You win!"
              : `${players[view.outcome.winnerIndex].display} wins!`
            : "No winners!"}
        </div>
      )}

      {/* ── Actions ── */}
      {myTurn && (
        <div className="pylActions">
          {timer && timer.timeRemainingMs !== null && (
            <div className={`pylTimer ${timer.timerWarning ? "pylTimer--warning" : ""}`}>
              {Math.ceil(timer.timeRemainingMs / 1000)}s
            </div>
          )}
          <div className="pylButtons">
            <button
              type="button"
              className="primary narrow"
              onClick={() => makeMove({ type: "roll" })}
            >
              Roll
            </button>
            <button
              type="button"
              className="secondary narrow"
              onClick={() => makeMove({ type: "sit" })}
            >
              Sit
            </button>
          </div>
        </div>
      )}

      {!view.finished && iAmPlaying && !myTurn && (
        <p className="pylWaiting">You are done — waiting for others...</p>
      )}
      {!view.finished && !iAmPlaying && <p className="pylWaiting">Spectating</p>}
    </div>
  );
}
