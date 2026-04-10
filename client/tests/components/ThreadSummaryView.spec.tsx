import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import ThreadSummaryView from "../../src/components/ThreadSummaryView.tsx";
import { LoginContext } from "../../src/contexts/LoginContext.ts";
import type { GameSocket } from "../../src/util/types.ts";

vi.mock("../../src/hooks/useTimeSince.ts", () => ({
  default: () => () => "1 minute ago",
}));

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="pathname">{location.pathname}</div>;
}

const socketStub = { on: vi.fn(), off: vi.fn(), emit: vi.fn() } as unknown as GameSocket;
const viewer = {
  username: "viewer",
  display: "Viewer",
  createdAt: new Date("2025-01-15"),
  balance: 50,
  reserved: 0,
};
const author = {
  username: "host",
  display: "Host Name",
  createdAt: new Date("2025-01-01"),
  balance: 30,
  reserved: 0,
};

function renderThreadSummary() {
  return render(
    <MemoryRouter initialEntries={["/forum"]}>
      <LoginContext
        value={{
          user: viewer,
          pass: "pwd",
          socket: socketStub,
          reset: vi.fn(),
          setUser: vi.fn(),
        }}
      >
        <Routes>
          <Route
            path="/forum"
            element={
              <>
                <LocationProbe />
                <ThreadSummaryView
                  threadId="thread-1"
                  createdBy={author}
                  createdAt={new Date("2025-01-20")}
                  title="Test thread"
                  comments={3}
                />
              </>
            }
          />
          <Route path="/forum/post/:threadId" element={<LocationProbe />} />
        </Routes>
      </LoginContext>
    </MemoryRouter>,
  );
}

describe("ThreadSummaryView component", () => {
  it("opens the author profile without navigating away from the forum list", () => {
    renderThreadSummary();

    fireEvent.click(screen.getByRole("button", { name: /host name/i }));

    expect(screen.getByRole("dialog", { name: /profile/i })).toBeInTheDocument();
    expect(screen.getByTestId("pathname")).toHaveTextContent("/forum");
  });
});
