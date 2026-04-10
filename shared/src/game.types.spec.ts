import { expect, describe, it } from "vitest";
import { zGameJoinByInvitePayload, zGuessMove, zNimMove, zPushYourLuckMove } from "./game.types.ts";

describe("zNimMove", () => {
  it("accepts valid inputs", () => {
    expect(zNimMove.safeParse(1)).toStrictEqual({ success: true, data: 1 });
    expect(zNimMove.safeParse(2)).toStrictEqual({ success: true, data: 2 });
    expect(zNimMove.safeParse(3)).toStrictEqual({ success: true, data: 3 });
  });

  it("rejects invalid inputs", () => {
    expect(zNimMove.safeParse(0)).toMatchObject({ success: false });
    expect(zNimMove.safeParse(4)).toMatchObject({ success: false });
    expect(zNimMove.safeParse(null)).toMatchObject({ success: false });
  });
});

describe("zGuessMove", () => {
  it("accepts valid inputs", () => {
    expect(zGuessMove.safeParse(1)).toStrictEqual({ success: true, data: 1 });
    expect(zGuessMove.safeParse(2)).toStrictEqual({ success: true, data: 2 });
    expect(zGuessMove.safeParse(17)).toStrictEqual({ success: true, data: 17 });
    expect(zGuessMove.safeParse(100)).toStrictEqual({ success: true, data: 100 });
  });

  it("rejects invalid inputs", () => {
    expect(zGuessMove.safeParse(0)).toMatchObject({ success: false });
    expect(zGuessMove.safeParse(101)).toMatchObject({ success: false });
    expect(zGuessMove.safeParse(-4)).toMatchObject({ success: false });
    expect(zGuessMove.safeParse(undefined)).toMatchObject({ success: false });
    expect(zGuessMove.safeParse("55")).toMatchObject({ success: false });
  });
});

describe("zPushYourLuckMove", () => {
  it("accepts roll and sit", () => {
    expect(zPushYourLuckMove.safeParse({ type: "roll" })).toMatchObject({ success: true });
    expect(zPushYourLuckMove.safeParse({ type: "sit" })).toMatchObject({ success: true });
  });

  it("rejects invalid payloads", () => {
    expect(zPushYourLuckMove.safeParse({ type: "fold" })).toMatchObject({ success: false });
    expect(zPushYourLuckMove.safeParse(null)).toMatchObject({ success: false });
    expect(zPushYourLuckMove.safeParse("roll")).toMatchObject({ success: false });
  });
});

describe("zGameJoinByInvitePayload", () => {
  it("accepts a non-empty invite code string", () => {
    expect(zGameJoinByInvitePayload.safeParse({ inviteCode: "abc" })).toMatchObject({
      success: true,
    });
  });

  it("rejects empty invite code", () => {
    expect(zGameJoinByInvitePayload.safeParse({ inviteCode: "" })).toMatchObject({
      success: false,
    });
  });
});
