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
 * a modal for confirming user actions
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
        aria-labelledby="modalTitle"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modalTitleBar" id="modalTitle">
          {title}
          <button className="modalCloseBtn" aria-label="Close" onClick={onCancel}>
            ✕
          </button>
        </div>
        <div className="modalBody">
          <div className="modalMessage">{message}</div>
        </div>
        <div className="modalActions">
          {cancelLabel && (
            <button className="narrow modalCancel" onClick={onCancel}>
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
