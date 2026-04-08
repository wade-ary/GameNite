import "./ThreadSummaryView.css";
import { NavLink } from "react-router-dom";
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

  return (
    <NavLink to={`/forum/post/${threadId}`} className="threadSummary" role="listitem">
      <div className="threadReplies">
        <MessageCircle size={15} strokeWidth={2.5} />
        <span>{comments}</span>
      </div>
      <div className="threadMain">
        <span className="threadTitle">{title}</span>
        <span className="threadMeta">
          <UserLink user={createdBy} capitalize /> · {timeSince(createdAt)}
        </span>
      </div>
    </NavLink>
  );
}
