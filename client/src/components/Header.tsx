import useLoginContext from "../hooks/useLoginContext.ts";
import "./Header.css";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { User, LogOut } from "lucide-react";
import BalanceDisplay from "./BalanceDisplay.tsx";

/**
 * Header component that renders the main title.
 */
export default function Header() {
  const { user, reset, socket, pass, setUser } = useLoginContext();
  const navigate = useNavigate();

  useEffect(() => {
    const handleBalanceUpdated = (updatedUser: typeof user) => {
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
        <button
          className="profileSection"
          onClick={() => navigate(`/profile/${user.username}`)}
          aria-label="View profile"
        >
          <User size={16} strokeWidth={2.5} />
          <span>{user.display}</span>
        </button>
        <button
          className="logoutSection"
          onClick={() => {
            reset();
            navigate("/login");
          }}
          aria-label="Log out"
        >
          <LogOut size={16} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
