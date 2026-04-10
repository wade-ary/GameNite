import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import UserProfileModal from "../../src/components/UserProfileModal.tsx";
import { LoginContext } from "../../src/contexts/LoginContext.ts";
import type { GameSocket } from "../../src/util/types.ts";
import {
  acceptFriendRequest,
  listFriendRequests,
  listFriends,
  sendFriendRequest,
} from "../../src/services/friendService.ts";

vi.mock("../../src/hooks/useTimeSince.ts", () => ({
  default: () => () => "2 days ago",
}));

vi.mock("../../src/services/friendService.ts", () => ({
  sendFriendRequest: vi.fn(),
  acceptFriendRequest: vi.fn(),
  listFriends: vi.fn(),
  listFriendRequests: vi.fn(),
}));

const mockedSendFriendRequest = vi.mocked(sendFriendRequest);
const mockedAcceptFriendRequest = vi.mocked(acceptFriendRequest);
const mockedListFriends = vi.mocked(listFriends);
const mockedListFriendRequests = vi.mocked(listFriendRequests);

const socketHandlers = new Map<string, () => void>();
const socketStub = {
  on: vi.fn((event: string, handler: () => void) => {
    socketHandlers.set(event, handler);
  }),
  off: vi.fn((event: string) => {
    socketHandlers.delete(event);
  }),
  emit: vi.fn(),
} as unknown as GameSocket;
const viewer = {
  username: "viewer",
  display: "Viewer",
  createdAt: new Date("2025-01-15"),
  balance: 50,
  reserved: 0,
};
const otherUser = {
  username: "host",
  display: "Host Name",
  createdAt: new Date("2025-01-01"),
  balance: 30,
  reserved: 0,
};

function renderModal() {
  return render(
    <LoginContext
      value={{
        user: viewer,
        pass: "pwd",
        socket: socketStub,
        reset: vi.fn(),
        setUser: vi.fn(),
      }}
    >
      <UserProfileModal user={otherUser} onClose={vi.fn()} />
    </LoginContext>,
  );
}

describe("UserProfileModal", () => {
  beforeEach(() => {
    mockedSendFriendRequest.mockReset();
    mockedAcceptFriendRequest.mockReset();
    mockedListFriends.mockReset();
    mockedListFriendRequests.mockReset();
    socketHandlers.clear();

    mockedListFriends.mockResolvedValue([]);
    mockedListFriendRequests.mockResolvedValue({ incoming: [], outgoing: [] });
  });

  it("shows a disabled request-sent button for outgoing friend requests", async () => {
    mockedListFriendRequests.mockResolvedValue({
      incoming: [],
      outgoing: [
        {
          requestId: "req-outgoing",
          sender: viewer,
          receiver: otherUser,
          status: "PENDING",
          createdAt: new Date("2025-02-01"),
        },
      ],
    });

    renderModal();

    const button = await screen.findByRole("button", { name: /request sent/i });
    expect(button).toBeDisabled();
  });

  it("shows a disabled already-friends button for existing friends", async () => {
    mockedListFriends.mockResolvedValue([
      {
        friendId: "friend-1",
        user: otherUser,
        createdAt: new Date("2025-02-01"),
        isOnline: true,
      },
    ]);

    renderModal();

    const button = await screen.findByRole("button", { name: /already friends/i });
    expect(button).toBeDisabled();
  });

  it("sends a friend request from the idle state and updates to sent", async () => {
    mockedSendFriendRequest.mockResolvedValue({
      requestId: "req-sent",
      sender: viewer,
      receiver: otherUser,
      status: "PENDING",
      createdAt: new Date("2025-02-01"),
    });

    renderModal();

    const button = await screen.findByRole("button", { name: /add friend/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockedSendFriendRequest).toHaveBeenCalledWith(
        { username: "viewer", password: "pwd" },
        "host",
      );
    });
    expect(await screen.findByRole("button", { name: /request sent/i })).toBeDisabled();
  });

  it("shows a send error and returns to the idle state", async () => {
    mockedSendFriendRequest.mockResolvedValue({ error: "Nope" } as never);

    renderModal();

    fireEvent.click(await screen.findByRole("button", { name: /add friend/i }));

    expect(await screen.findByText("Nope")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add friend/i })).toBeEnabled();
  });

  it("shows an accept button for incoming requests and accepts them", async () => {
    mockedListFriendRequests.mockResolvedValue({
      incoming: [
        {
          requestId: "req-incoming",
          sender: otherUser,
          receiver: viewer,
          status: "PENDING",
          createdAt: new Date("2025-02-01"),
        },
      ],
      outgoing: [],
    });
    mockedAcceptFriendRequest.mockResolvedValue({ ok: true });

    renderModal();

    const button = await screen.findByRole("button", { name: /accept request/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockedAcceptFriendRequest).toHaveBeenCalledWith(
        { username: "viewer", password: "pwd" },
        "req-incoming",
      );
    });
    expect(await screen.findByRole("button", { name: /already friends/i })).toBeDisabled();
  });

  it("shows an accept error and restores the incoming-request state", async () => {
    mockedListFriendRequests.mockResolvedValue({
      incoming: [
        {
          requestId: "req-incoming",
          sender: otherUser,
          receiver: viewer,
          status: "PENDING",
          createdAt: new Date("2025-02-01"),
        },
      ],
      outgoing: [],
    });
    mockedAcceptFriendRequest.mockResolvedValue({ error: "Request expired" } as never);

    renderModal();

    fireEvent.click(await screen.findByRole("button", { name: /accept request/i }));

    expect(await screen.findByText("Request expired")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /accept request/i })).toBeEnabled();
  });

  it("shows initial load errors from friend lookups", async () => {
    mockedListFriends.mockResolvedValue({ error: "Unable to load friends" } as never);

    renderModal();

    expect(await screen.findByText("Unable to load friends")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add friend/i })).toBeEnabled();
  });

  it("refreshes the modal state in real time when socket updates arrive", async () => {
    let requests = { incoming: [], outgoing: [] } as {
      incoming: Array<{
        requestId: string;
        sender: typeof otherUser;
        receiver: typeof viewer;
        status: "PENDING";
        createdAt: Date;
      }>;
      outgoing: Array<never>;
    };
    mockedListFriendRequests.mockImplementation(() => Promise.resolve(requests));

    renderModal();
    expect(await screen.findByRole("button", { name: /add friend/i })).toBeInTheDocument();

    requests = {
      incoming: [
        {
          requestId: "req-live",
          sender: otherUser,
          receiver: viewer,
          status: "PENDING",
          createdAt: new Date("2025-02-01"),
        },
      ],
      outgoing: [],
    };

    socketHandlers.get("friendRequestsUpdated")?.();

    expect(await screen.findByRole("button", { name: /accept request/i })).toBeInTheDocument();
  });
});
