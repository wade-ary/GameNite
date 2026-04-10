import "./NewGameModal.css";
import { gameNames, visibilityLabels } from "@gamenite/shared/src/util/consts.ts";
import type { GameKey, VisibilityType } from "@gamenite/shared";
import useNewGameForm, { type WagerMode } from "../hooks/useNewGameForm.ts";
import WagerConfirmationModal from "./WagerConfirmationModal.tsx";
import { Gamepad2, Eye } from "lucide-react";

interface NewGameModalProps {
  onClose: () => void;
}

export default function NewGameModal({ onClose }: NewGameModalProps) {
  const {
    gameKey,
    setGameKey,
    visibility,
    setVisibility,
    wagerMode,
    setWagerMode,
    wagerAmount,
    setWagerAmount,
    showCreateConfirm,
    pendingWagerAmount,
    err,
    setErr,
    handleSubmit,
    handleCreateConfirm,
    handleCreateCancel,
  } = useNewGameForm();

  return (
    <>
      <div className="overlay" role="presentation" onClick={onClose}>
        <div
          className="modal newGameModal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="newGameTitle"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modalTitleBar" id="newGameTitle">
            Create new game
            <button className="modalCloseBtn" aria-label="Close" onClick={onClose}>
              ✕
            </button>
          </div>
          <div className="newGameBody">
            <div className="newGameSection">
              <div className="newGameLabel">
                <Gamepad2 size={13} strokeWidth={2.5} />
                Game
              </div>
              <div className="optionGroup">
                {Object.entries(gameNames).map(([key, name]) => (
                  <button
                    key={key}
                    type="button"
                    className={`optionBtn ${gameKey === key ? "optionBtn--active" : ""}`}
                    onClick={() => {
                      setGameKey(key as GameKey);
                      setErr(null);
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <div className="newGameSection">
              <div className="newGameLabel">
                <Eye size={13} strokeWidth={2.5} />
                Visibility
              </div>
              <div className="optionGroup">
                {(Object.entries(visibilityLabels) as [VisibilityType, string][]).map(
                  ([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`optionBtn ${visibility === key ? "optionBtn--active" : ""}`}
                      onClick={() => setVisibility(key)}
                    >
                      {label}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="newGameSection">
              <div className="newGameLabel">
                <img src="/game-coin.png" alt="" aria-hidden="true" className="newGameCoin" />
                Wager
              </div>
              <div className="optionGroup">
                {(["NON_WAGERED", "WAGERED"] as WagerMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`optionBtn ${wagerMode === mode ? "optionBtn--active" : ""}`}
                    onClick={() => {
                      setWagerMode(mode);
                      setErr(null);
                    }}
                  >
                    {mode === "NON_WAGERED" ? "Non-wagered" : "Wagered"}
                  </button>
                ))}
              </div>
            </div>

            {wagerMode === "WAGERED" && (
              <div className="newGameSection">
                <div className="newGameLabel">Wager amount</div>
                <div className="newGameWagerRow">
                  <img src="/game-coin.png" alt="" aria-hidden="true" className="newGameCoin" />
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={wagerAmount}
                    aria-label="Game wager amount"
                    onChange={(e) => {
                      setWagerAmount(e.target.value);
                      setErr(null);
                    }}
                  />
                </div>
              </div>
            )}

            {err && <p className="error-message">{err}</p>}

            <div className="modalActions">
              <button type="button" className="narrow modalCancel" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="narrow primary"
                onClick={handleSubmit}
                disabled={!gameKey}
              >
                Create Game
              </button>
            </div>
          </div>
        </div>
      </div>

      {showCreateConfirm && (
        <WagerConfirmationModal
          wagerAmount={pendingWagerAmount ?? Number(wagerAmount)}
          onConfirm={handleCreateConfirm}
          onCancel={handleCreateCancel}
        />
      )}
    </>
  );
}
