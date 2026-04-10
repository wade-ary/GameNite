import { useEffect, useState } from "react";
import useAuth from "../hooks/useAuth";
import useLoginContext from "../hooks/useLoginContext";
import { listTransactions, type TransactionWithGameType } from "../services/currencyService";
import { Sword } from "lucide-react";

const cellStyle: React.CSSProperties = {
  border: "1px solid #ccc",
  padding: "8px",
  textAlign: "left",
};

/**
 * Annotate each transaction with the user's balance *before* that transaction
 * was applied, reconstructed by walking the list in reverse from the current
 * live balance.
 *
 * The server returns transactions newest-first, so we iterate in that order:
 * for each row, record the current running value as `balanceAfter`, then
 * subtract the delta to get the value before that transaction.
 *
 * Direction of each delta:
 * - `RESERVE` and `LOSS` decrease the balance (positive difference).
 * - `WIN` and `RELEASE` increase the balance (negative difference, i.e. we
 *   subtract a negative).
 *
 * @param wagers - Transactions ordered newest-first (as returned by the API)
 * @param startingBalance - The user's live balance from `LoginContext`
 * @returns The same transactions enriched with a `balanceAfter` field
 */
function computeWagersWithBalance(wagers: TransactionWithGameType[], startingBalance: number) {
  return wagers.reduce(
    (acc, w) => {
      const balanceAfter = acc.runningBalance;
      const difference = w.type === "RESERVE" || w.type === "LOSS" ? w.amount : -w.amount;
      return {
        runningBalance: acc.runningBalance + difference,
        result: [...acc.result, { ...w, balanceAfter }],
      };
    },
    {
      runningBalance: startingBalance,
      result: [] as (TransactionWithGameType & { balanceAfter: number })[],
    },
  ).result;
}

export default function WagerHistory() {
  const [wagers, setWagers] = useState<TransactionWithGameType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const auth = useAuth();
  const { user } = useLoginContext();

  const wagersWithBalance = computeWagersWithBalance(wagers, user.balance);

  useEffect(() => {
    const fetchTransactions = async () => {
      setIsLoading(true);
      const res = await listTransactions(auth);
      if (!("error" in res)) setWagers(res);
      setIsLoading(false);
    };
    fetchTransactions();
  }, [auth]);
  if (isLoading) return <div className="centered">Loading...</div>;
  return (
    <div className="content">
      <h2 className="iconHeading">
        <Sword size={20} strokeWidth={2.5} />
        Wager history
      </h2>
      {wagers.length !== 0 ? (
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead>
            <tr>
              <th style={cellStyle}>Game</th>
              <th style={cellStyle}>Type</th>
              <th style={cellStyle}>Amount</th>
              <th style={cellStyle}>Updated Balance</th>
              <th style={cellStyle}>Date</th>
            </tr>
          </thead>
          <tbody>
            {wagersWithBalance.map((w) => (
              <tr key={w.transactionId}>
                <td style={cellStyle}>
                  {w.gameType.charAt(0).toUpperCase() + w.gameType.slice(1)}
                </td>
                <td
                  style={{
                    ...cellStyle,
                    color: w.type === "WIN" ? "green" : w.type === "RESERVE" ? "blue" : "red",
                  }}
                >
                  {w.type}
                </td>
                <td style={cellStyle}>{w.amount}</td>
                <td style={cellStyle}>{w.balanceAfter.toFixed(2)}</td>
                <td style={cellStyle}>{new Date(w.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="centered">No wagers yet.</div>
      )}
    </div>
  );
}
