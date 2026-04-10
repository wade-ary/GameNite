import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import GameSummaryView from "../../src/components/GameSummaryView.tsx";
import { LoginContext } from "../../src/contexts/LoginContext.ts";
import type { GameInfo } from "@gamenite/shared";
import type { GameSocket } from "../../src/util/types.ts";
import { visibilityLabels } from "@gamenite/shared/src/util/consts.ts";

const mockedUseNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const mod = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...mod, useNavigate: () => mockedUseNavigate };
});

vi.mock("../../src/hooks/useTimeSince.ts", () => ({
  default: () => () => "1 minute ago",
}));

const socketStub = { on: vi.fn(), off: vi.fn(), emit: vi.fn() } as unknown as GameSocket;

const viewer = {
  username: "viewer",
  display: "Viewer",
  createdAt: new Date("2025-01-15"),
  balance: 50,
  reserved: 0,
};

const host = {
  username: "host",
  display: "Host Name",
  createdAt: new Date("2025-01-01"),
  balance: 50,
  reserved: 0,
};

function buildGame(visibility: GameInfo["visibility"]): GameInfo {
  return {
    gameId: "game-test-id",
    type: "nim",
    visibility,
    status: "waiting",
    chat: "chat-id",
    players: [host],
    createdAt: new Date("2025-01-10"),
    createdBy: host,
    minPlayers: 2,
  };
}

function renderGameSummary(game: GameInfo) {
  return render(
    <MemoryRouter>
      <LoginContext
        value={{
          user: viewer,
          pass: "pwd",
          socket: socketStub,
          reset: vi.fn(),
          setUser: vi.fn(),
        }}
      >
        <GameSummaryView {...game} />
      </LoginContext>
    </MemoryRouter>,
  );
}

describe("GameSummaryView component", () => {
  beforeEach(() => {
    mockedUseNavigate.mockReset();
  });

  it("displays the Public visibility badge for PUBLIC games", () => {
    renderGameSummary(buildGame("PUBLIC"));

    expect(screen.getByText(visibilityLabels.PUBLIC)).toBeInTheDocument();
    const badge = screen.getByText(visibilityLabels.PUBLIC).closest("span");
    expect(badge).toHaveClass("visibility", "visibility-public");
  });

  it("displays the Friends only visibility badge for FRIENDS_ONLY games", () => {
    renderGameSummary(buildGame("FRIENDS_ONLY"));

    expect(screen.getByText(visibilityLabels.FRIENDS_ONLY)).toBeInTheDocument();
    const badge = screen.getByText(visibilityLabels.FRIENDS_ONLY).closest("span");
    expect(badge).toHaveClass("visibility", "visibility-friends_only");
  });

  it("displays the Invite only visibility badge for INVITE_ONLY games", () => {
    renderGameSummary(buildGame("INVITE_ONLY"));

    expect(screen.getByText(visibilityLabels.INVITE_ONLY)).toBeInTheDocument();
    const badge = screen.getByText(visibilityLabels.INVITE_ONLY).closest("span");
    expect(badge).toHaveClass("visibility", "visibility-invite_only");
  });
});
