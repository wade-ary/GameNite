import "./BalanceDisplay.css";

interface BalanceDisplayProps {
  balance: number;
}

/**
 * Displays a user's balance
 */
export default function BalanceDisplay({ balance }: BalanceDisplayProps) {
  return (
    <div className="balanceDisplay" aria-label="Player balance">
      <img src="/game-coin.png" alt="" className="balanceCoin" aria-hidden="true" />
      <span className="balanceValue">{balance.toFixed(2)}</span>
    </div>
  );
}
