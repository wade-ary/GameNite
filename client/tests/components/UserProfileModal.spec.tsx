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

const socketStub = { on: vi.fn(), off: vi.fn(), emit: vi.fn() } as unknown as GameSocket;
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
  });
});
