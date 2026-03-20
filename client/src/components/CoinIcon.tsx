import "./CoinIcon.css";

/**
 * Displays a coin icon
 */
export default function CoinIcon() {
  return (
    <div className="balanceDisplay">
      <img src="/game-coin.png" alt="" className="balanceCoin" aria-hidden="true" />
    </div>
  );
}
