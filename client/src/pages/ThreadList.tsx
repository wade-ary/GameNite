import { useNavigate } from "react-router-dom";
import ThreadSummaryView from "../components/ThreadSummaryView.tsx";
import useThreadList from "../hooks/useThreadList.ts";
import { MessageSquare } from "lucide-react";

export default function ThreadList() {
  const threadList = useThreadList();
  const navigate = useNavigate();

  return (
    <div className="content">
      <div className="spacedSection">
        <div className="sectionTitle">
          <h2 className="iconHeading">
            <MessageSquare size={20} strokeWidth={2.5} />
            All forum posts
          </h2>
          <button className="primary narrow" onClick={() => navigate("/forum/post/new")}>
            Create New Post
          </button>
        </div>
        <>
          {"message" in threadList ? (
            threadList.message
          ) : (
            <div className="dottedList" role="list">
              {threadList.map((thread) => (
                <ThreadSummaryView {...thread} key={thread.threadId.toString()} />
              ))}
            </div>
          )}
        </>
      </div>
    </div>
  );
}
