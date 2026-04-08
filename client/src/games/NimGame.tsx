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

  function sendAbilityMove(ability: NimSpecialAbilityType, amount?: number) {
    const move: NimMove = {
      kind: "ability",
      ability,
      ...(amount !== undefined ? { amount } : {}),
    } as NimMove;
    makeMove(move);
  }

  /** Player's name */
  function playerDisplay(index: number) {
    return index === userPlayerIndex ? "you" : players[index].display;
  }

  /** Possessive form of player's name */
  function playerPoss(index: number) {
    return index === userPlayerIndex ? "your" : `${players[index].display}'s`;
  }

  return (
    <div className="content spacedSection">
      <div>
        The game of Nim is played as follows:
        <ol>
          <li>The game starts with a pile of objects. </li>
          <li>Players take turns removing objects from the pile. </li>
          <li>On their turn, a player must remove 1, 2, or 3 objects from the pile. </li>
          <li>The player who removes the last object loses the game. </li>
        </ol>
        Think strategically and try to force your opponent into a losing position!
      </div>
      <hr />
      <h2>Current game</h2>
      <div>
        There are {view.remaining} object{view.remaining !== 1 && "s"} left in the pile.
      </div>
      {view.remaining > 0 && <div>Currently it is {playerPoss(view.nextPlayer)} turn</div>}
      {view.remaining === 0 && (
        <div>
          The game is over: {playerDisplay(view.nextPlayer)} won by forcing{" "}
          {playerDisplay(1 - view.nextPlayer)} to take the last object.
        </div>
      )}
      {userPlayerIndex >= 0 && (
        <>
          <div
            style={{ display: "flex", flexDirection: "row", gap: "0.5rem", marginTop: "0.5rem" }}
          >
            <button
              className="secondary narrow"
              disabled={normalDisabled || view.remaining < 1}
              onClick={() => makeMove(1)}
            >
              Take one
            </button>
            <button
              disabled={normalDisabled || view.remaining < 2}
              className="secondary narrow"
              onClick={() => makeMove(2)}
            >
              Take two
            </button>
            <button
              disabled={normalDisabled || view.remaining < 3}
              className="secondary narrow"
              onClick={() => makeMove(3)}
            >
              Take three
            </button>
          </div>

          {view.myAbility && (
            <div style={{ marginTop: "1rem" }}>
              <div style={{ marginBottom: "0.25rem" }}>Special ability:</div>

              {view.myAbility === "passTurn" && (
                <button
                  className="secondary narrow"
                  disabled={abilityDisabled}
                  onClick={() => sendAbilityMove("passTurn")}
                >
                  Pass
                </button>
              )}

              {view.myAbility === "removeUpTo5" && (
                <div style={{ display: "flex", flexDirection: "row", gap: "0.5rem" }}>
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
                <div style={{ display: "flex", flexDirection: "row", gap: "0.5rem" }}>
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
        </>
      )}
    </div>
  );
}
