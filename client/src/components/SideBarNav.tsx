import "./SideBarNav.css";
import { useEffect, useState } from "react";
import { NavLink, type NavLinkRenderProps } from "react-router-dom";
import useAuth from "../hooks/useAuth.ts";
import { listFriendRequests } from "../services/friendService.ts";

/**
 * The SideBarNav component contains the primary naviagation menu. It
 * highlights the currently selected page and triggers navigation when the
 * menu items are clicked.
 */
export default function SideBarNav() {
  const [showOptions, setShowOptions] = useState<boolean>(false);
  const auth = useAuth();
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

    window.addEventListener("friendRequestsUpdated", handleFriendRequestsUpdated);

    const intervalId = window.setInterval(() => {
      void refreshIncomingRequestCount();
    }, 30000);

    return () => {
      ignore = true;
      window.removeEventListener("friendRequestsUpdated", handleFriendRequestsUpdated);
      window.clearInterval(intervalId);
    };
  }, [auth]);

  return (
    <div className="sideBarNav">
      <NavLink to="/" className={navClass}>
        Home
      </NavLink>
      <NavLink to="/games" className={navClass}>
        Games
      </NavLink>
      <NavLink to="/friends" className={navClass}>
        <span>Friends</span>
        {incomingRequestCount > 0 && (
          <span
            className="friendsRequestBadge"
            aria-label={`${incomingRequestCount} request${incomingRequestCount === 1 ? "" : "s"}`}
          >
            {incomingRequestCount} request{incomingRequestCount === 1 ? "" : "s"}
          </span>
        )}
      </NavLink>
      <NavLink to="/forum" className={navClass}>
        Forum
      </NavLink>
      <NavLink
        to={`/profile/${username}`}
        id="menu_user"
        className={navClass}
        onClick={toggleOptions}
      >
        Profile
      </NavLink>
      <NavLink to="/wager-history" className={navClass}>
        Wager History
      </NavLink>
    </div>
  );
}
