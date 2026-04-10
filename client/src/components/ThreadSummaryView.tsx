import "./ThreadSummaryView.css";
import { NavLink, useNavigate } from "react-router-dom";
import type { ThreadSummary } from "@gamenite/shared";
import { MessageCircle } from "lucide-react";
import useTimeSince from "../hooks/useTimeSince.ts";
import UserLink from "./UserLink.tsx";

/**
 * Summarizes information for a single thread as part of a list of threads
 */
export default function ThreadSummaryView({
  threadId,
  createdBy,
  createdAt,
  title,
  comments,
}: ThreadSummary) {
  const timeSince = useTimeSince();
  const navigate = useNavigate();

  return (
    <div
      className="threadSummary"
      role="listitem"
      onClick={() => navigate(`/forum/post/${threadId}`)}
    >
      <div className="threadReplies">
        <MessageCircle size={15} strokeWidth={2.5} />
        <span>{comments}</span>
      </div>
      <div className="threadMain">
        <NavLink
          to={`/forum/post/${threadId}`}
          className="threadTitle"
          onClick={(e) => e.stopPropagation()}
        >
          {title}
        </NavLink>
        <span className="threadMeta">
          <UserLink user={createdBy} capitalize /> · {timeSince(createdAt)}
        </span>
      </div>
    </div>
  );
}
