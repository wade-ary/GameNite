import "./SideBarNav.css";
import { useEffect, useState } from "react";
import { NavLink, type NavLinkRenderProps } from "react-router-dom";
import { Home, Gamepad2, Users, MessageSquare, User, Sword } from "lucide-react";
import useAuth from "../hooks/useAuth.ts";
import useLoginContext from "../hooks/useLoginContext.ts";
import { listFriendRequests } from "../services/friendService.ts";

/**
 * The SideBarNav component contains the primary naviagation menu. It
 * highlights the currently selected page and triggers navigation when the
 * menu items are clicked.
 */
export default function SideBarNav() {
  const [showOptions, setShowOptions] = useState<boolean>(false);
  const auth = useAuth();
  const { socket } = useLoginContext();
  const { username } = auth;
  const [incomingRequestCount, setIncomingRequestCount] = useState<number>(0);

  const toggleOptions = () => {
    setShowOptions(!showOptions);
  };

  const navClass = ({ isActive }: NavLinkRenderProps) =>
    `menu_button ${isActive ? "menu_selected" : ""}`;

  useEffect(() => {
    let ignore = false;

    const refreshIncomingRequestCount = async () => {
      const requestsRes = await listFriendRequests(auth);
      if (ignore || "error" in requestsRes) return;
      setIncomingRequestCount(requestsRes.incoming.length);
    };

    void refreshIncomingRequestCount();

    const handleFriendRequestsUpdated: EventListener = (event) => {
      const friendRequestEvent = event as CustomEvent<{ incomingCount?: number }>;
      setIncomingRequestCount(friendRequestEvent.detail?.incomingCount ?? 0);
    };

    const handleSocketFriendRequestsUpdated = ({ incomingCount }: { incomingCount: number }) => {
      setIncomingRequestCount(incomingCount);
      window.dispatchEvent(
        new CustomEvent("friendRequestsUpdated", {
          detail: { incomingCount },
        }),
      );
    };

    window.addEventListener("friendRequestsUpdated", handleFriendRequestsUpdated);
    socket.on("friendRequestsUpdated", handleSocketFriendRequestsUpdated);

    const intervalId = window.setInterval(() => {
      void refreshIncomingRequestCount();
    }, 30000);

    return () => {
      ignore = true;
      window.removeEventListener("friendRequestsUpdated", handleFriendRequestsUpdated);
      socket.off("friendRequestsUpdated", handleSocketFriendRequestsUpdated);
      window.clearInterval(intervalId);
    };
  }, [auth, socket]);

  return (
    <div className="sideBarNav">
      <NavLink to="/" className={navClass}>
        <Home size={18} strokeWidth={2.5} /> Home
      </NavLink>
      <NavLink to="/games" className={navClass}>
        <Gamepad2 size={18} strokeWidth={2.5} /> Games
      </NavLink>
      <NavLink to="/friends" className={navClass}>
        <Users size={18} strokeWidth={2.5} />
        <span>Friends</span>
        {incomingRequestCount > 0 && (
          <span
            className="friendsRequestBadge notifBadge"
            aria-label={`${incomingRequestCount} request${incomingRequestCount === 1 ? "" : "s"}`}
          >
            {incomingRequestCount}
          </span>
        )}
      </NavLink>
      <NavLink to="/forum" className={navClass}>
        <MessageSquare size={18} strokeWidth={2.5} /> Forum
      </NavLink>
      <NavLink
        to={`/profile/${username}`}
        id="menu_user"
        className={navClass}
        onClick={toggleOptions}
      >
        <User size={18} strokeWidth={2.5} /> Profile
      </NavLink>
      <NavLink to="/wager-history" className={navClass}>
        <Sword size={18} strokeWidth={2.5} /> Wagers
      </NavLink>
    </div>
  );
}
