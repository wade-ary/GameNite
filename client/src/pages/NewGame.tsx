import useNewGameForm from "../hooks/useNewGameForm.ts";
import { gameNames, visibilityLabels } from "../util/consts.ts";

export default function NewGame() {
  const { gameKey, visibility, handleInputChange, handleVisibilityChange, err, handleSubmit } =
    useNewGameForm();

  return (
    <form className="content spacedSection" onSubmit={handleSubmit}>
      <h2>Create new game</h2>
      <div>
        <select value={gameKey} aria-label="Game selection" onChange={(e) => handleInputChange(e)}>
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
      {err && <p className="error-message">{err}</p>}
      <div>
        <button className="primary narrow">Create New Game</button>
      </div>
    </form>
  );
}
