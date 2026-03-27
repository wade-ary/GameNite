import "./ConfirmationModal.css";
import { type ReactNode } from "react";

interface ConfirmationModalProps {
  title: ReactNode;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * a modal for confirminguser actions
 */
export default function ConfirmationModal({
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}: ConfirmationModalProps) {
  return (
    <div className="overlay" role="presentation" onClick={onCancel}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="title"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="title">{title}</h3>
        <div className="modalMessage">{message}</div>
        <div className="modalActions">
          {cancelLabel && (
            <button className="narrow secondary" onClick={onCancel}>
              {cancelLabel}
            </button>
          )}
          <button className="narrow primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
