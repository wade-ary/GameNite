import "./WagerConfirmationModal.css";
import ConfirmationModal from "./ConfirmationModal.tsx";

interface WagerConfirmationModalProps {
  /** The coin amount the player is about to stake. Displayed in the modal body. */
  wagerAmount: number;
  /** Called when the player clicks "Continue" to proceed with the wager. */
  onConfirm: () => void;
  /** Called when the player clicks "Cancel" to abort. */
  onCancel: () => void;
}

/**
 * Confirmation modal shown before a wagered game create or join is submitted.
 * Displays the coin amount and asks the player to confirm before funds are reserved.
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
