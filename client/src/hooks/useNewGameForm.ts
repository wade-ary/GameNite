import type { GameKey, VisibilityType } from "@gamenite/shared";
import { useState } from "react";
import useAuth from "./useAuth.ts";
import { useNavigate } from "react-router-dom";
import { createGame } from "../services/gameService.ts";
import useLoginContext from "./useLoginContext.ts";

export type WagerMode = "NON_WAGERED" | "WAGERED";

const INSUFFICIENT_CREATE_WAGER_ERROR = "Insufficient balance to create wagered game";
const FRIENDLY_INSUFFICIENT_CREATE_WAGER_ERROR = "You don't have enough coins to make that wager.";

function normalizeCreateGameError(error: string) {
  if (error === INSUFFICIENT_CREATE_WAGER_ERROR) {
    return FRIENDLY_INSUFFICIENT_CREATE_WAGER_ERROR;
  }
  return error;
}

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

  const submitCreate = async (wagerAmountToUse?: number) => {
    setErr(null);
    const game = await createGame(auth, gameKey as GameKey, visibility, wagerAmountToUse);
    if ("error" in game) {
      setErr(normalizeCreateGameError(game.error));
      return;
    }
    navigate(`/game/${game.gameId}`);
  };

  const handleSubmit = async () => {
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
