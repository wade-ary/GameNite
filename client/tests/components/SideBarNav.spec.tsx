import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import SideBarNav from "../../src/components/SideBarNav.tsx";
import { LoginContext } from "../../src/contexts/LoginContext.ts";
import type { GameSocket } from "../../src/util/types.ts";
import { listFriendRequests } from "../../src/services/friendService.ts";

vi.mock("../../src/services/friendService.ts", () => ({
  listFriendRequests: vi.fn(),
}));

const mockedListFriendRequests = vi.mocked(listFriendRequests);
const socketHandlers = new Map<string, (payload: unknown) => void>();
const socketStub = {
  on: vi.fn((event: string, handler: (payload: unknown) => void) => {
    socketHandlers.set(event, handler);
  }),
  off: vi.fn((event: string) => {
    socketHandlers.delete(event);
  }),
  emit: vi.fn(),
} as unknown as GameSocket;

function renderSideBar() {
  return render(
    <MemoryRouter>
      <LoginContext
        value={{
          user: {
            username: "viewer",
            display: "Viewer",
            createdAt: new Date("2025-01-15"),
            balance: 50,
            reserved: 0,
          },
          pass: "pwd",
          socket: socketStub,
          reset: vi.fn(),
          setUser: vi.fn(),
        }}
      >
        <SideBarNav />
      </LoginContext>
    </MemoryRouter>,
  );
}

describe("SideBarNav", () => {
  beforeEach(() => {
    mockedListFriendRequests.mockReset();
    socketHandlers.clear();
    mockedListFriendRequests.mockResolvedValue({ incoming: [], outgoing: [] });
  });

  it("shows the initial incoming request count from the API", async () => {
    mockedListFriendRequests.mockResolvedValue({
      incoming: [{ requestId: "req-1" } as never, { requestId: "req-2" } as never],
      outgoing: [],
    });

    renderSideBar();

    expect(await screen.findByLabelText("2 requests")).toBeInTheDocument();
  });

  it("updates the badge in real time from socket events", async () => {
    renderSideBar();

    await waitFor(() => {
      expect(mockedListFriendRequests).toHaveBeenCalled();
    });

    act(() => {
      socketHandlers.get("friendRequestsUpdated")?.({ incomingCount: 3 });
    });

    expect(screen.getByLabelText("3 requests")).toBeInTheDocument();
  });

  it("updates the badge from window events and uses the singular label", async () => {
    renderSideBar();

    await waitFor(() => {
      expect(mockedListFriendRequests).toHaveBeenCalled();
    });

    act(() => {
      window.dispatchEvent(
        new CustomEvent("friendRequestsUpdated", {
          detail: { incomingCount: 1 },
        }),
      );
    });

    expect(screen.getByLabelText("1 request")).toBeInTheDocument();
  });

  it("handles API errors without showing a badge", async () => {
    mockedListFriendRequests.mockResolvedValue({ error: "boom" } as never);

    renderSideBar();

    await waitFor(() => {
      expect(mockedListFriendRequests).toHaveBeenCalled();
    });
    expect(screen.queryByLabelText(/request/)).not.toBeInTheDocument();
  });

  it("allows the profile link click handler to run without errors", () => {
    renderSideBar();

    fireEvent.click(screen.getByRole("link", { name: /profile/i }));

    expect(screen.getByRole("link", { name: /profile/i })).toBeInTheDocument();
  });
});
