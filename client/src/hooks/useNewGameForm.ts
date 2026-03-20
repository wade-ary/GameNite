import type { GameKey, VisibilityType } from "@gamenite/shared";
import { type ChangeEvent, useState, type SubmitEvent } from "react";
import useAuth from "./useAuth.ts";
import { useNavigate } from "react-router-dom";
import { createGame } from "../services/gameService.ts";

type WagerMode = "NON_WAGERED" | "WAGERED";

/**
 * Custom hook to manage game creation form logic
 * @throws if outside a LoginContext
 * @returns an object containing
 *  - Form value `gameKey`
 *  - Possibly-null error message `err`
 *  - Form handlers `handleInputChange` and `handleSubmit`
 */
export default function useNewGameForm() {
  const [gameKey, setGameKey] = useState<GameKey | "">("");
  const [visibility, setVisibility] = useState<VisibilityType>("PUBLIC");
  const [wagerMode, setWagerMode] = useState<WagerMode>("NON_WAGERED");
  const [wagerAmount, setWagerAmount] = useState<string>("10");
  const [err, setErr] = useState<string | null>(null);
  const auth = useAuth();
  const navigate = useNavigate();

  const handleInputChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setErr(null);

    // type assertion is safe because NewGame.tsx only allows selection of
    // valid game keys
    setGameKey(e.target.value as GameKey | "");
  };

  const handleVisibilityChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setVisibility(e.target.value as VisibilityType);
  };

  const handleWagerModeChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setErr(null);
    setWagerMode(e.target.value as WagerMode);
  };

  const handleWagerAmountChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErr(null);
    setWagerAmount(e.target.value);
  };

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (gameKey === "") {
      setErr("Please select a game");
      return;
    }

    const parsedWagerAmount = Number.parseInt(wagerAmount, 10);
    if (
      wagerMode === "WAGERED" &&
      (!Number.isInteger(parsedWagerAmount) ||
        Number.isNaN(parsedWagerAmount) ||
        parsedWagerAmount < 1)
    ) {
      setErr("Wager amount must be a whole number of at least 1");
      return;
    }

    setErr(null);
    const game = await createGame(
      auth,
      gameKey,
      visibility,
      wagerMode === "WAGERED" ? parsedWagerAmount : undefined,
    );
    if ("error" in game) {
      setErr(game.error);
      return;
    }
    navigate(`/game/${game.gameId}`);
  };

  return {
    gameKey,
    visibility,
    wagerMode,
    wagerAmount,
    err,
    handleInputChange,
    handleVisibilityChange,
    handleWagerModeChange,
    handleWagerAmountChange,
    handleSubmit,
  };
}
