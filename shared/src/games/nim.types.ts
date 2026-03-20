import { z } from "zod";

/**
 * The internal state of a Nim game needs to keep track of:
 *  - how many objects are left
 *  - whose turn is next
 *  - which ability each player has
 *  - whether each player's special ability has been used
 */
export interface NimState {
  remaining: number;
  nextPlayer: number;
  abilities: readonly [NimSpecialAbilityType, NimSpecialAbilityType];
  abilityUsed: readonly [boolean, boolean];
}

/**
 * The view of a Nim game for a particular player or watcher.
 * Players only see their own ability, never the opponent's ability.
 */
export interface NimView {
  remaining: number;
  nextPlayer: number;
  myAbility: NimSpecialAbilityType | null;
  myAbilityUsed: boolean;
  opponentAbilityUsed: boolean;
}

/**
 * The different special abilities a Nim player can be assigned.
 * These are shared so both client and server agree on the labels.
 */
export const zNimSpecialAbilityType = z.enum(["removeUpTo5", "add1To3", "passTurn"]);
export type NimSpecialAbilityType = z.infer<typeof zNimSpecialAbilityType>;

/**
 * A "normal" Nim move: take 1–3 tokens. This is the legacy / simple move.
 */
export const zNimNormalMoveNumber = z.int().gte(1).lte(3);

/**
 * Normal move, explicit variant form (used going forward).
 */
export const zNimNormalMove = z.object({
  kind: z.literal("normal"),
  take: zNimNormalMoveNumber,
});

/**
 * Using a special ability instead of a normal move.
 * `amount` is only required for abilities that change the pile size.
 */
export const zNimAbilityMove = z.object({
  kind: z.literal("ability"),
  ability: zNimSpecialAbilityType,
  amount: z.int().optional(),
});

/**
 * Full Nim move union.
 *
 * For backward compatibility, we still accept a bare number (1–3)
 * as a normal move from existing clients.
 */
export const zNimMove = z.union([zNimNormalMoveNumber, zNimNormalMove, zNimAbilityMove]);
export type NimMove = z.infer<typeof zNimMove>;

