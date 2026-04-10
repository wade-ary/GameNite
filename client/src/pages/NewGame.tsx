import useNewGameForm from "../hooks/useNewGameForm.ts";
import { gameNames, visibilityLabels } from "@gamenite/shared/src/util/consts.ts";
import WagerConfirmationModal from "../components/WagerConfirmationModal.tsx";
import { Gamepad2 } from "lucide-react";

export default function NewGame() {
  const {
    gameKey,
    visibility,
    wagerMode,
    wagerAmount,
    showCreateConfirm,
    pendingWagerAmount,
    handleInputChange,
    handleVisibilityChange,
    handleWagerModeChange,
    handleWagerAmountChange,
    handleCreateConfirm,
    handleCreateCancel,
    err,
    handleSubmit,
  } = useNewGameForm();

  return (
    <>
      <form className="content spacedSection" onSubmit={handleSubmit}>
        <h2 className="iconHeading">
          <Gamepad2 size={20} strokeWidth={2.5} />
          Create new game
        </h2>
        <div>
          <select
            value={gameKey}
            aria-label="Game selection"
            onChange={(e) => handleInputChange(e)}
          >
            <option value="">— Select a game —</option>
            {Object.entries(gameNames).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>
            Visibility
            <select
              value={visibility}
              aria-label="Game visibility selection"
              onChange={(e) => handleVisibilityChange(e)}
            >
              {Object.entries(visibilityLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div>
          <label>
            Game type
            <select
              value={wagerMode}
              aria-label="Game wager mode selection"
              onChange={(e) => handleWagerModeChange(e)}
            >
              <option value="NON_WAGERED">Non-wagered</option>
              <option value="WAGERED">Wagered</option>
            </select>
          </label>
        </div>
        {wagerMode === "WAGERED" && (
          <div>
            <label>
              Wager amount
              <input
                type="number"
                min={1}
                step={1}
                value={wagerAmount}
                aria-label="Game wager amount"
                onChange={(e) => handleWagerAmountChange(e)}
              />
            </label>
          </div>
        )}
        {err && <p className="error-message">{err}</p>}
        <div>
          <button type="submit" className="primary narrow">
            Create New Game
          </button>
        </div>
      </form>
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
