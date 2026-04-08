import "./WagerResultModal.css";
import ConfirmationModal from "./ConfirmationModal.tsx";

interface WagerResultModalProps {
  outcome: "win" | "loss" | "draw";
  amountDelta: number;
  currentBalance: number;
  onClose: () => void;
}

function coinLabel(amount: number) {
  return amount === 1 ? "coin" : "coins";
}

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
