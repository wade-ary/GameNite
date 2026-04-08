import "./NimGame.css";
import type { NimMove, NimView, NimSpecialAbilityType } from "@gamenite/shared";
import type { GameProps } from "../util/types.ts";

export default function NimGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<NimView, NimMove>) {
  const isMyTurn = userPlayerIndex === view.nextPlayer;
  const normalDisabled = !isMyTurn || view.remaining === 0;
  const abilityDisabled =
    !isMyTurn || view.remaining === 0 || view.myAbility === null || view.myAbilityUsed;
  const gameOver = view.remaining === 0;

  function sendAbilityMove(ability: NimSpecialAbilityType, amount?: number) {
    const move: NimMove = {
      kind: "ability",
      ability,
      ...(amount !== undefined ? { amount } : {}),
    } as NimMove;
    makeMove(move);
  }

  function playerDisplay(index: number) {
    return index === userPlayerIndex ? "you" : players[index].display;
  }

  function playerPoss(index: number) {
    return index === userPlayerIndex ? "your" : `${players[index].display}'s`;
  }

  const bannerClass = gameOver
    ? "turnBanner turnBanner--over"
    : isMyTurn
      ? "turnBanner turnBanner--mine"
      : "turnBanner turnBanner--theirs";

  const bannerText = gameOver
    ? `Game over — ${playerDisplay(view.nextPlayer)} wins!`
    : isMyTurn
      ? "Your turn"
      : `${playerPoss(view.nextPlayer)} turn`;

  return (
    <div className="nimGame">
      <div className={bannerClass}>{bannerText}</div>

      <div className="nimPile">
        <div className="nimCount">{view.remaining}</div>
        <div className="nimPileLabel">objects in the pile</div>
        {view.remaining > 0 && (
          <div className="nimDots">
            {Array.from({ length: Math.min(view.remaining, 24) }).map((_, i) => (
              <span key={i} className="nimDot" />
            ))}
            {view.remaining > 24 && <span className="nimDotMore">+{view.remaining - 24}</span>}
          </div>
        )}
      </div>

      {userPlayerIndex >= 0 && !gameOver && (
        <div className="nimActions">
          <div className="nimActionLabel">Take objects</div>
          <div className="nimButtons">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                className="secondary narrow"
                disabled={normalDisabled || view.remaining < n}
                onClick={() => makeMove(n)}
              >
                Take {n}
              </button>
            ))}
          </div>

          {view.myAbility && (
            <div className="nimSpecial">
              <div className="nimActionLabel">Special ability</div>
              {view.myAbility === "passTurn" && (
                <button
                  className="secondary narrow"
                  disabled={abilityDisabled}
                  onClick={() => sendAbilityMove("passTurn")}
                >
                  Pass turn
                </button>
              )}
              {view.myAbility === "removeUpTo5" && (
                <div className="nimButtons">
                  {[1, 2, 3, 4, 5].map((amount) => (
                    <button
                      key={amount}
                      className="secondary narrow"
                      disabled={abilityDisabled || amount > view.remaining}
                      onClick={() => sendAbilityMove("removeUpTo5", amount)}
                    >
                      Take {amount}
                    </button>
                  ))}
                </div>
              )}
              {view.myAbility === "add1To3" && (
                <div className="nimButtons">
                  {[1, 2, 3].map((amount) => (
                    <button
                      key={amount}
                      className="secondary narrow"
                      disabled={abilityDisabled}
                      onClick={() => sendAbilityMove("add1To3", amount)}
                    >
                      Add {amount}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
