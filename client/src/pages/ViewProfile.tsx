import type { SafeUserInfo } from "@gamenite/shared";
import { useEffect, useState } from "react";
import { User } from "lucide-react";
import useTimeSince from "../hooks/useTimeSince";
import { getUserById } from "../services/userService";
import "./Profile.css";

interface ViewProfileProps {
  username: string;
}

function getInitials(display: string, username: string) {
  const source = (display.trim() || username).trim();
  return source
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");
}

export default function ViewProfile({ username }: ViewProfileProps) {
  const [state, setState] = useState<
    { type: "waiting" } | { type: "error"; msg: string } | { type: "profile"; user: SafeUserInfo }
  >({ type: "waiting" });
  const timeSince = useTimeSince();

  useEffect(() => {
    let cancel = false;
    getUserById(username)
      .then((res) => {
        if (cancel) return;
        if ("error" in res) setState({ type: "error", msg: res.error });
        else setState({ type: "profile", user: res });
      })
      .catch((err) => {
        if (!cancel) setState({ type: "error", msg: `${err}` });
      });
    return () => {
      cancel = true;
    };
  }, [username]);

  if (state.type === "waiting") return <div className="content">Loading…</div>;
  if (state.type === "error")
    return (
      <div className="content" style={{ color: "red" }}>
        {state.msg}
      </div>
    );

  const { user } = state;

  return (
    <div className="content spacedSection">
      <h2 className="iconHeading">
        <User size={20} strokeWidth={2.5} />
        Profile
      </h2>
      <div className="profileHero">
        <div className="profileAvatar" aria-hidden="true">
          {getInitials(user.display, user.username)}
        </div>
        <div className="profileHeroInfo">
          <div className="profileName">{user.display}</div>
          <div className="profileUsername">@{user.username}</div>
          <div className="profileMeta">Joined {timeSince(user.createdAt)}</div>
        </div>
      </div>
    </div>
  );
}
