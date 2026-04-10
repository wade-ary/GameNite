import { createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import NewGame from "../../src/pages/NewGame.tsx";

const { mockNavigate, mockCreateGame } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockCreateGame: vi.fn(),
}));

vi.mock("../../src/hooks/useAuth.ts", () => ({
  default: () => ({ username: "user1", password: "pwd1111" }),
}));

vi.mock("../../src/hooks/useLoginContext.ts", () => ({
  default: () => ({ user: { balance: 100 } }),
}));

vi.mock("../../src/services/gameService.ts", () => ({
  createGame: mockCreateGame,
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe("NewGame", () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    mockCreateGame.mockReset();
    mockCreateGame.mockResolvedValue({ gameId: "game-123" });
  });

  it("prevents the browser's default form submit and creates the game in-place", async () => {
    render(
      <MemoryRouter>
        <NewGame />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Game selection"), {
      target: { value: "nim" },
    });

    const submitButton = screen.getByRole("button", { name: "Create New Game" });
    const form = submitButton.closest("form");
    expect(form).not.toBeNull();

    const submitEvent = createEvent.submit(form!);
    fireEvent(form!, submitEvent);

    expect(submitEvent.defaultPrevented).toBe(true);

    await waitFor(() => {
      expect(mockCreateGame).toHaveBeenCalledWith(
        { username: "user1", password: "pwd1111" },
        "nim",
        "PUBLIC",
        undefined,
      );
    });

    expect(mockNavigate).toHaveBeenCalledWith("/game/game-123");
  });
});
