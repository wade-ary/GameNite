import { useEffect, useState } from "react";
import useAuth from "../hooks/useAuth";
import { listTransactions, type TransactionWithGameType } from "../services/currencyService";
import { Sword } from "lucide-react";

const cellStyle: React.CSSProperties = {
  border: "1px solid #ccc",
  padding: "8px",
  textAlign: "left",
};

export default function WagerHistory() {
  const [wagers, setWagers] = useState<TransactionWithGameType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const auth = useAuth();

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
              <th style={cellStyle}>Date</th>
            </tr>
          </thead>
          <tbody>
            {wagers.map((w) => (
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
