import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { createAndLoadGame } from "./testUtils.ts";

let userContext1: BrowserContext;
let userContext2: BrowserContext;
let page1: Page;
let page2: Page;

test.beforeEach(async ({ browser }) => {
  userContext1 = await browser.newContext();
  userContext2 = await browser.newContext();
  page1 = await userContext1.newPage();
  page2 = await userContext2.newPage();
});

test.afterEach(async () => {
  await userContext1.close();
  await userContext2.close();
});

test.describe("The game selection infrastructure", () => {
  test("should support creating a new Push Your Luck game and having a second user join it", async () => {
    await createAndLoadGame(page1, page2, "pushYourLuck", false, true);
  });
});

test.describe("The game of Push Your Luck", () => {
  test.beforeEach(async () => {
    await createAndLoadGame(page1, page2, "pushYourLuck", false, false);
  });

  test("enables rolling for both players and locks a player after sitting", async () => {
    await expect(page1.getByRole("button", { name: "Roll" })).toBeVisible();
    await expect(page1.getByRole("button", { name: "Sit" })).toBeVisible();
    await expect(page2.getByRole("button", { name: "Roll" })).toBeVisible();
    await expect(page2.getByRole("button", { name: "Sit" })).toBeVisible();

    await page1.getByRole("button", { name: "Sit" }).click();

    await expect(page1.getByText("You are finished — waiting for others...")).toBeVisible();
    await expect(page1.getByRole("button", { name: "Roll" })).toHaveCount(0);
    await expect(page1.getByRole("button", { name: "Sit" })).toHaveCount(0);

    await expect(page2.getByRole("button", { name: "Roll" })).toBeVisible();
    await expect(page2.getByRole("button", { name: "Sit" })).toBeVisible();
    await expect(page2.getByText(/: Done/)).toBeVisible();
  });

  test("ends the round with no winners when everyone sits immediately", async () => {
    await page1.getByRole("button", { name: "Sit" }).click();
    await page2.getByRole("button", { name: "Sit" }).click();

    await expect(page1.getByText("NO WINNERS", { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page2.getByText("NO WINNERS", { exact: true })).toBeVisible({ timeout: 10000 });

    await expect(page1.getByText("Game Ends - NO WINNERS")).toBeVisible({ timeout: 5000 });
    await expect(page2.getByText("Game Ends - NO WINNERS")).toBeVisible({ timeout: 5000 });

    await expect(page1.getByText("Busted")).toHaveCount(2);
    await expect(page2.getByText("Busted")).toHaveCount(2);
  });
});
