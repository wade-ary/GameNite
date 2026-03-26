import useLoginContext from "../hooks/useLoginContext.ts";
import "./Header.css";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import BalanceDisplay from "./BalanceDisplay.tsx";

/**
 * Header component that renders the main title.
 */
export default function Header() {
  const { user, reset, socket, pass, setUser } = useLoginContext();
  const navigate = useNavigate();

  useEffect(() => {
    // Subscribe once per socket connection so the server can emit
    // `balanceUpdated` events to this client.
    const handleBalanceUpdated = (updatedUser: typeof user) => {
      // Keep the LoginContext user object in sync with the backend.
      setUser(updatedUser);
    };

    socket.on("balanceUpdated", handleBalanceUpdated);

    socket.emit("userSubscribe", {
      auth: { username: user.username, password: pass },
      payload: {},
    });

    return () => {
      socket.off("balanceUpdated", handleBalanceUpdated);
    };
  }, [socket, user.username, pass, setUser]);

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
