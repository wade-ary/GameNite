import { type GameKey, type VisibilityType } from "@gamenite/shared";

export const gameNames: { [key in GameKey]: string } = {
  nim: "Nim",
  guess: "Number Guesser",
  pushYourLuck: "Push Your Luck",
};

export const visibilityLabels: { [key in VisibilityType]: string } = {
  PUBLIC: "Public",
  FRIENDS_ONLY: "Friends only",
  INVITE_ONLY: "Invite only",
};
