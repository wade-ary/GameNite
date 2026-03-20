import "./WagerConfirmationModal.css";
import ConfirmationModal from "./ConfirmationModal.tsx";

interface WagerConfirmationModalProps {
  wagerAmount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * modal for confirming wager amounts for creating a game and joining a game
 */
export default function WagerConfirmationModal({
  wagerAmount,
  onConfirm,
  onCancel,
}: WagerConfirmationModalProps) {
  return (
    <ConfirmationModal
      title="Confirm wager"
      message={
        <>
          Are you sure you want to wager{" "}
          <span className="wagerCoinWrap">
            <img src="/game-coin.png" alt="" className="balanceCoin" aria-hidden="true" />
            <span className="wagerAmount">{wagerAmount}</span>
          </span>
          ?
        </>
      }
      confirmLabel="Continue"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
