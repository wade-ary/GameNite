import type { SafeUserInfo } from "@gamenite/shared";
import { useState } from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import useLoginContext from "../hooks/useLoginContext.ts";
import UserProfileModal from "./UserProfileModal.tsx";
import "./UserLink.css";

interface UserLinkProps {
  user: SafeUserInfo;
  capitalize?: boolean;
}

export default function UserLink({ user, capitalize }: UserLinkProps) {
  const loggedInUser = useLoginContext();
  const [showProfile, setShowProfile] = useState(false);

  if (user.username === loggedInUser.user.username) {
    return capitalize ? "You" : "you";
  }

  return (
    <>
      <NavLink
        to={`/profile/${user.username}`}
        className="userLinkBtn"
        aria-label={`${user.display} (${user.username})`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setShowProfile(true);
        }}
      >
        {user.display}
      </NavLink>
      {showProfile &&
        createPortal(
          <UserProfileModal user={user} onClose={() => setShowProfile(false)} />,
          document.body,
        )}
    </>
  );
}
