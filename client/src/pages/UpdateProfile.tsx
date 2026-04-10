import { useState } from "react";
import { User } from "lucide-react";
import useLoginContext from "../hooks/useLoginContext";
import useTimeSince from "../hooks/useTimeSince";
import useEditProfileForm from "../hooks/useEditProfileForm";
import "./Profile.css";

function getInitials(display: string, username: string) {
  const source = (display.trim() || username).trim();
  return source
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");
}

export default function UpdateProfile() {
  const { user } = useLoginContext();
  const timeSince = useTimeSince();
  const [showPass, setShowPass] = useState(false);
  const { display, setDisplay, password, setPassword, confirm, setConfirm, err, handleSubmit } =
    useEditProfileForm();

  return (
    <form className="content spacedSection" onSubmit={handleSubmit}>
      <h2 className="iconHeading">
        <User size={20} strokeWidth={2.5} />
        Profile
      </h2>

      <div className="profileHero">
        <div className="profileAvatar" aria-hidden="true">
          {getInitials(display || user.display, user.username)}
        </div>
        <div className="profileHeroInfo">
          <div className="profileName">{display.trim() || user.display}</div>
          <div className="profileUsername">@{user.username}</div>
          <div className="profileMeta">Joined {timeSince(user.createdAt)}</div>
        </div>
      </div>

      <hr />

      <div className="spacedSection">
        <h3>Display name</h3>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input
            className="widefill notTooWide"
            value={display}
            onChange={(e) => setDisplay(e.target.value)}
            autoComplete="nickname"
          />
          <button
            type="button"
            className="secondary narrow"
            onClick={() => setDisplay(user.display)}
          >
            Reset
          </button>
        </div>
      </div>

      <hr />

      <div className="spacedSection">
        <h3>Reset password</h3>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input
            type={showPass ? "text" : "password"}
            className="widefill notTooWide"
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
          <button
            type="button"
            className="secondary narrow"
            onClick={() => {
              setPassword("");
              setConfirm("");
            }}
          >
            Reset
          </button>
          <button
            type="button"
            className="secondary narrow"
            aria-label={showPass ? "Hide password" : "Reveal password"}
            onClick={() => setShowPass((v) => !v)}
          >
            {showPass ? "Hide" : "Reveal"}
          </button>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input
            type={showPass ? "text" : "password"}
            className="widefill notTooWide"
            placeholder="Confirm new password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
          />
        </div>
      </div>

      <hr />

      {err && <p className="error-message">{err}</p>}

      <div>
        <button className="primary narrow">Submit</button>
      </div>
      <div className="smallAndGray">After updating your profile, you will be logged out</div>
    </form>
  );
}
