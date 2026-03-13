import useLoginContext from "../hooks/useLoginContext.ts";
import "./Header.css";
import { useNavigate } from "react-router-dom";
import BalanceDisplay from "./BalanceDisplay.tsx";

/**
 * Header component that renders the main title.
 */
export default function Header() {
  const { user, reset } = useLoginContext();
  const navigate = useNavigate();

  return (
    <div id="header" className="header">
      <div className="title">GameNite!</div>
      <div className="sessionSummary">
        <BalanceDisplay balance={user.balance} />
        <span className="signedInText">Signed in as {user.display}</span>
      </div>
      <button
        className="narrowcenter secondary"
        onClick={() => {
          reset();
          navigate("/login");
        }}
      >
        Log Out
      </button>
      <button
        className="narrowcenter secondary"
        onClick={() => navigate(`/profile/${user.username}`)}
      >
        View Profile
      </button>
    </div>
  );
}
