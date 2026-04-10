import "./WagerResultModal.css";
import ConfirmationModal from "./ConfirmationModal.tsx";

interface WagerResultModalProps {
  /** Whether the current player won, lost, or drew the wagered game. */
  outcome: "win" | "loss" | "draw";
  /**
   * Net coin change for the player:
   * - positive on a win (`(playerCount - 1) × wagerAmount`)
   * - negative on a loss (`-wagerAmount`)
   * - `0` on a draw or non-wagered game
   */
  amountDelta: number;
  /** The player's balance *after* the wager was settled, used in the message. */
  currentBalance: number;
  /** Called when the player dismisses the modal. */
  onClose: () => void;
}

/** Returns the correct singular/plural label for a coin amount. */
function coinLabel(amount: number) {
  return amount === 1 ? "coin" : "coins";
}

/**
 * Build the modal title line. Wagered games show the coin delta inline;
 * non-wagered games show a plain win/lose string.
 */
function outcomeTitle(outcome: WagerResultModalProps["outcome"], amountDelta: number) {
  const amount = Math.abs(amountDelta);
  const wagered = amountDelta !== 0;

  switch (outcome) {
    case "win":
      return wagered ? (
        <span className="wagerResultSingleLine">
          <span>You won</span>
          <span className="wagerResultCoinWrap">
            <img src="/game-coin.png" alt="" className="balanceCoin" aria-hidden="true" />
            <span>{amount}</span>
          </span>
          <span>{coinLabel(amount)}!</span>
        </span>
      ) : (
        "You win!"
      );
    case "loss":
      return wagered ? (
        <span className="wagerResultSingleLine">
          <span>You lost</span>
          <span className="wagerResultCoinWrap">
            <img src="/game-coin.png" alt="" className="balanceCoin" aria-hidden="true" />
            <span>{amount}</span>
          </span>
          <span>!</span>
        </span>
      ) : (
        "You lose!"
      );
    case "draw":
      return "Draw!";
  }
}

/**
 * Render the updated-balance line below the title. Returns `null` for
 * non-wagered games (where `amountDelta` is 0) since there is nothing to
 * report.
 */
function balanceMessage(
  outcome: WagerResultModalProps["outcome"],
  currentBalance: number,
  amountDelta: number,
) {
  if (amountDelta === 0) return null;

  if (outcome === "draw") {
    return <p className="wagerResultText">You did not win or lose any coins.</p>;
  }

  return (
    <p className="wagerResultText wagerResultSingleLine">
      Your new balance is{" "}
      <span className="wagerResultCoinWrap">
        <img src="/game-coin.png" alt="" className="balanceCoin" aria-hidden="true" />
        <span>{currentBalance.toFixed(2)}</span>
      </span>
      .
    </p>
  );
}

/**
 * Modal shown when a wagered game ends, displaying the outcome (win/loss/draw),
 * the coin delta, and the player's new balance. Also shown for non-wagered
 * games, where the delta is 0 and no balance line is rendered.
 */
export default function WagerResultModal({
  outcome,
  amountDelta,
  currentBalance,
  onClose,
}: WagerResultModalProps) {
  return (
    <ConfirmationModal
      title={outcomeTitle(outcome, amountDelta)}
      message={
        <div className="wagerResultContent">
          {outcome === "win" && (
            <img src="/stars.png" alt="" aria-hidden="true" className="wagerResultImage" />
          )}
          {outcome === "loss" && (
            <img src="/sad.png" alt="" aria-hidden="true" className="wagerResultImage" />
          )}
          {outcome === "draw" && (
            <img src="/handshake.png" alt="" aria-hidden="true" className="wagerResultImage" />
          )}
          {balanceMessage(outcome, currentBalance, amountDelta)}
        </div>
      }
      confirmLabel="Close"
      cancelLabel={null}
      onConfirm={onClose}
      onCancel={onClose}
    />
  );
}
