import type { GameKey, VisibilityType } from "@gamenite/shared";
import { useState, type FormEvent, type MouseEvent } from "react";
import useAuth from "./useAuth.ts";
import { useNavigate } from "react-router-dom";
import { createGame } from "../services/gameService.ts";
import useLoginContext from "./useLoginContext.ts";

/** Whether the game being created will have a coin wager. */
export type WagerMode = "NON_WAGERED" | "WAGERED";

/** Error string returned by the server when the creator's balance is too low. */
const INSUFFICIENT_CREATE_WAGER_ERROR = "Insufficient balance to create wagered game";
/** User-facing version of the server's insufficient-balance error. */
const FRIENDLY_INSUFFICIENT_CREATE_WAGER_ERROR = "You don't have enough coins to make that wager.";

function normalizeCreateGameError(error: string) {
  if (error === INSUFFICIENT_CREATE_WAGER_ERROR) {
    return FRIENDLY_INSUFFICIENT_CREATE_WAGER_ERROR;
  }
  return error;
}

/**
 * Form state and submission logic for the "Create new game" page.
 *
 * Handles wager-specific flow:
 * 1. Validates the wager amount (must be a positive integer).
 * 2. Guards against insufficient balance *before* making a network call.
 * 3. Shows a `WagerConfirmationModal` when the user picks `WAGERED` mode.
 * 4. On confirmation calls `createGame` with the wager amount and navigates to
 *    the new game page.
 *
 * The `pendingWagerAmount` / `showCreateConfirm` pair implements the two-step
 * confirmation dance: the amount is captured at submit time and consumed only
 * when the user clicks "Continue" in the modal.
 */
type SubmitTriggerEvent = FormEvent<HTMLFormElement> | MouseEvent<HTMLButtonElement>;

export default function useNewGameForm() {
  const [gameKey, setGameKey] = useState<GameKey | "">("");
  const [visibility, setVisibility] = useState<VisibilityType>("PUBLIC");
  const [wagerMode, setWagerMode] = useState<WagerMode>("NON_WAGERED");
  const [wagerAmount, setWagerAmount] = useState<string>("10");
  const [showCreateConfirm, setShowCreateConfirm] = useState<boolean>(false);
  const [pendingWagerAmount, setPendingWagerAmount] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { user } = useLoginContext();
  const auth = useAuth();
  const navigate = useNavigate();

  /** Submit the create request. Pass a wager amount only for wagered games. */
  const submitCreate = async (wagerAmountToUse?: number) => {
    setErr(null);
    const game = await createGame(auth, gameKey as GameKey, visibility, wagerAmountToUse);
    if ("error" in game) {
      setErr(normalizeCreateGameError(game.error));
      return;
    }
    navigate(`/game/${game.gameId}`);
  };

  /**
   * Called when the form is submitted. For wagered games, validates the amount
   * and opens the confirmation modal instead of immediately creating the game.
   */
  const handleSubmit = async (event?: SubmitTriggerEvent) => {
    event?.preventDefault();
    setErr(null);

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

  /** User clicked "Continue" in the wager confirmation modal — create the game. */
  const handleCreateConfirm = async () => {
    const amount = pendingWagerAmount;
    setShowCreateConfirm(false);
    setPendingWagerAmount(null);
    await submitCreate(amount ?? undefined);
  };

  /** User clicked "Cancel" in the wager confirmation modal — discard pending wager. */
  const handleCreateCancel = () => {
    setShowCreateConfirm(false);
    setPendingWagerAmount(null);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setGameKey(e.target.value as GameKey);
  };

  const handleVisibilityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setVisibility(e.target.value as VisibilityType);
  };

  const handleWagerModeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setWagerMode(e.target.value as WagerMode);
  };

  const handleWagerAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setWagerAmount(e.target.value);
  };

  return {
    gameKey,
    setGameKey,
    visibility,
    setVisibility,
    wagerMode,
    setWagerMode,
    wagerAmount,
    setWagerAmount,
    showCreateConfirm,
    pendingWagerAmount,
    err,
    setErr,
    handleSubmit,
    handleCreateConfirm,
    handleCreateCancel,
    handleInputChange,
    handleVisibilityChange,
    handleWagerModeChange,
    handleWagerAmountChange,
  };
}
