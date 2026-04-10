import "./ConfirmationModal.css";
import type { GameKey } from "@gamenite/shared";
import { gameNames } from "@gamenite/shared/src/util/consts.ts";

interface HowToPlayModalProps {
  gameType: GameKey;
  onClose: () => void;
}

function GameDirections({ gameType }: { gameType: GameKey }) {
  switch (gameType) {
    case "nim":
      return (
        <>
          <p>
            The game starts with a pile of objects. Players take turns removing objects from the
            pile.
          </p>
          <ul>
            <li>On your turn, remove 1, 2, or 3 objects.</li>
            <li>
              The player forced to take the last object <strong>loses</strong>.
            </li>
            <li>Think ahead — try to leave your opponent in a losing position!</li>
          </ul>
          <p>Some games include a one-time special ability (pass, remove up to 5, or add 1–3).</p>
        </>
      );
    case "guess":
      return (
        <>
          <p>
            A secret number between 1 and 100 is chosen. Each player gets a fixed number of guesses.
          </p>
          <ul>
            <li>Early guesses give vague hints; later guesses reveal more.</li>
            <li>
              Your <strong>final guess</strong> determines how you rank — closest to the secret
              wins.
            </li>
            <li>If multiple players tie on distance, it's a draw.</li>
          </ul>
          <p>Use your hints wisely and save your most precise guess for last!</p>
        </>
      );
    case "pushYourLuck":
      return (
        <>
          <p>
            Roll or sit privately — only you see your own score. Everyone else just sees Rolling or
            Done.
          </p>
          <ul>
            <li>Each roll adds to your score, but busting (rolling a 1) sets you to 0.</li>
            <li>Sit to lock in your score safely.</li>
            <li>
              You have <strong>60 seconds</strong>. When time runs out, scores are revealed.
            </li>
            <li>Highest score wins. Ties result in no winner.</li>
          </ul>
          <p>Know when to push your luck and when to play it safe!</p>
        </>
      );
  }
}

export default function HowToPlayModal({ gameType, onClose }: HowToPlayModalProps) {
  return (
    <div className="overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="howToPlayTitle"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modalTitleBar" id="howToPlayTitle">
          How to play — {gameNames[gameType]}
          <button className="modalCloseBtn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modalBody" style={{ textAlign: "left" }}>
          <div className="modalMessage">
            <GameDirections gameType={gameType} />
          </div>
        </div>
        <div className="modalActions">
          <button className="narrow primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
