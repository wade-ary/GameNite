import type { GameKey, VisibilityType } from "@gamenite/shared";
import { type ChangeEvent, useState, type SubmitEvent } from "react";
import useAuth from "./useAuth.ts";
import { useNavigate } from "react-router-dom";
import { createGame } from "../services/gameService.ts";
import useLoginContext from "./useLoginContext.ts";

type WagerMode = "NON_WAGERED" | "WAGERED";

const INSUFFICIENT_CREATE_WAGER_ERROR = "Insufficient balance to create wagered game";
const FRIENDLY_INSUFFICIENT_CREATE_WAGER_ERROR = "You don't have enough coins to make that wager.";

function normalizeCreateGameError(error: string) {
  if (error === INSUFFICIENT_CREATE_WAGER_ERROR) {
    return FRIENDLY_INSUFFICIENT_CREATE_WAGER_ERROR;
  }

  return error;
}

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
  // Default to the most discoverable option; users can explicitly narrow access
  // to friends or invite-only when they want a more private waiting room.
  const [visibility, setVisibility] = useState<VisibilityType>("PUBLIC");
  const [wagerMode, setWagerMode] = useState<WagerMode>("NON_WAGERED");
  const [wagerAmount, setWagerAmount] = useState<string>("10");
  const [showCreateConfirm, setShowCreateConfirm] = useState<boolean>(false);
  const [pendingWagerAmount, setPendingWagerAmount] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { user } = useLoginContext();
  const auth = useAuth();
  const navigate = useNavigate();

  const submitCreate = async (wagerAmountToUse?: number) => {
    setErr(null);
    const game = await createGame(auth, gameKey as GameKey, visibility, wagerAmountToUse);
    if ("error" in game) {
      setErr(normalizeCreateGameError(game.error));
      return;
    }
    navigate(`/game/${game.gameId}`);
  };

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

    if (wagerMode === "WAGERED" && user.balance < parsedWagerAmount) {
      setErr(FRIENDLY_INSUFFICIENT_CREATE_WAGER_ERROR);
      return;
    }

    if (wagerMode === "WAGERED") {
      setPendingWagerAmount(parsedWagerAmount);
      setShowCreateConfirm(true);
      return;
    }

    await submitCreate(undefined);
  };

  const handleCreateConfirm = async () => {
    const amount = pendingWagerAmount;
    setShowCreateConfirm(false);
    setPendingWagerAmount(null);
    await submitCreate(amount ?? undefined);
  };

  const handleCreateCancel = () => {
    setShowCreateConfirm(false);
    setPendingWagerAmount(null);
  };

  return {
    gameKey,
    visibility,
    wagerMode,
    wagerAmount,
    showCreateConfirm,
    pendingWagerAmount,
    err,
    handleInputChange,
    handleVisibilityChange,
    handleWagerModeChange,
    handleWagerAmountChange,
    handleSubmit,
    handleCreateConfirm,
    handleCreateCancel,
  };
}
