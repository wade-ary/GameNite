import "./GameSummaryView.css";
import type { GameInfo } from "@gamenite/shared";
import { NavLink, useNavigate } from "react-router-dom";
import { gameNames, visibilityLabels } from "@gamenite/shared/src/util/consts.ts";
import useTimeSince from "../hooks/useTimeSince.ts";
import UserLink from "./UserLink.tsx";

/**
 * Summarizes information for a single game as a card
 */
export default function GameSummaryView({
  gameId,
  status,
  type,
  players,
  createdAt,
  createdBy,
  wagerAmount,
  visibility,
}: GameInfo) {
  const timeSince = useTimeSince();
  const navigate = useNavigate();
  const numPlayers = players.length;
  const wagered = wagerAmount && wagerAmount > 0;

  return (
    <div className="gameSummary" role="listitem" onClick={() => navigate(`/game/${gameId}`)}>
      <div className="gameSummaryBadges">
        <span className={`gameBadge status-${status}`}>
          {status}
          {status !== "done" && ` · ${numPlayers}p`}
        </span>
        <span className="gameBadge wager">
          {wagered ? (
            <>
              <img src="/game-coin.png" alt="" aria-hidden="true" className="gameBadgeCoin" />
              {wagerAmount}
            </>
          ) : (
            "non-wagered"
          )}
        </span>
        <span className={`gameBadge visibility visibility-${visibility.toLowerCase()}`}>
          {visibilityLabels[visibility]}
        </span>
      </div>
      <NavLink
        to={`/game/${gameId}`}
        className="gameSummaryTitle"
        onClick={(e) => e.stopPropagation()}
      >
        {gameNames[type]}
      </NavLink>
      <div className="gameSummaryMeta">
        <UserLink user={createdBy} capitalize /> · {timeSince(createdAt)}
      </div>
    </div>
  );
}
