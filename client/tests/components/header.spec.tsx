import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import Header from "../../src/components/Header.tsx";
import { LoginContext } from "../../src/contexts/LoginContext.ts";
import type { GameSocket } from "../../src/util/types.ts";

const mockedUseNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const mod = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...mod, useNavigate: () => mockedUseNavigate };
});
const mockedReset = vi.fn();
const mockedSetUser = vi.fn();

describe("Header component", () => {
  beforeEach(() => {
    mockedUseNavigate.mockReset();
    mockedReset.mockReset();
  });

  it("displays the display name, not the username", () => {
    render(
      <LoginContext
        value={{
          user: {
            username: "username",
            display: "displayname",
            createdAt: new Date("01-02-2025"),
            balance: 0,
            reserved: 0,
          },
          pass: "pwd",
          socket: { on: vi.fn(), off: vi.fn(), emit: vi.fn() } as unknown as GameSocket,
          reset: mockedReset,
          setUser: mockedSetUser,
        }}
      >
        <Header />
      </LoginContext>,
    );

    expect(screen.getByText(/displayname/)).not.toBeNull();
  });

  it("pressing Log Out causes a state reset and navigation", () => {
    render(
      <LoginContext
        value={{
          user: {
            username: "username123",
            display: "displayname",
            createdAt: new Date("01-02-2025"),
            balance: 0,
            reserved: 0,
          },
          pass: "pwd",
          socket: { on: vi.fn(), off: vi.fn(), emit: vi.fn() } as unknown as GameSocket,
          reset: mockedReset,
          setUser: mockedSetUser,
        }}
      >
        <Header />
      </LoginContext>,
    );

    fireEvent.click(screen.getByRole("button", { name: /log out/i }));
    expect(mockedReset).toHaveBeenCalledOnce();
    expect(mockedUseNavigate).toHaveBeenCalledExactlyOnceWith("/login");
  });

  it("pressing View Profile navigates to the current user profile", () => {
    render(
      <LoginContext
        value={{
          user: {
            username: "username123",
            display: "displayname",
            createdAt: new Date("01-02-2025"),
            balance: 0,
            reserved: 0,
          },
          pass: "pwd",
          socket: { on: vi.fn(), off: vi.fn(), emit: vi.fn() } as unknown as GameSocket,
          reset: mockedReset,
          setUser: mockedSetUser,
        }}
      >
        <Header />
      </LoginContext>,
    );

    fireEvent.click(screen.getByRole("button", { name: /view profile/i }));
    expect(mockedUseNavigate).toHaveBeenCalledExactlyOnceWith("/profile/username123");
  });
});
