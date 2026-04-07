import { type GameKey, type VisibilityType } from "@gamenite/shared";

export const gameNames: { [key in GameKey]: string } = {
  nim: "Nim",
  guess: "Number Guesser",
  pushYourLuck: "Push Your Luck",
};

/**
 * Human-readable labels for the shared visibility enum.
 * These labels are reused in the create-game form, lobby cards, and live game panel
 * so the UI explains the same access rules everywhere.
 */
/* eslint-disable @typescript-eslint/naming-convention */
export const visibilityLabels: { [key in VisibilityType]: string } = {
  PUBLIC: "Public",
  FRIENDS_ONLY: "Friends only",
  INVITE_ONLY: "Invite only",
};
/* eslint-enable @typescript-eslint/naming-convention */
