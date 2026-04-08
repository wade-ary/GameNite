import { test, expect, type Page } from "@playwright/test";

async function openGameCreationUI(page: Page) {
  await page.getByRole("button", { name: "Create New Game" }).click();

  return Promise.race([
    page.waitForURL("/game/new", { timeout: 5_000 }).then(() => "route" as const),
    page
      .getByRole("button", { name: "Nim" })
      .waitFor({ state: "visible", timeout: 5_000 })
      .then(() => "modal" as const),
  ]);
}

async function configureWageredNimGame(page: Page, amount: string) {
  const flow = await openGameCreationUI(page);

  if (flow === "route") {
    await page.getByLabel("Game selection").selectOption("nim");
    await page.getByLabel("Game wager mode selection").selectOption("WAGERED");
    await page.getByLabel("Game wager amount").fill(amount);
    await page.getByRole("button", { name: "Create New Game" }).click();
    return;
  }

  await page.getByRole("button", { name: "Nim", exact: true }).click();
  await page.getByRole("button", { name: "Wagered", exact: true }).click();
  await page.getByLabel("Game wager amount").fill(amount);
  await page.getByRole("button", { name: "Create Game", exact: true }).click();
}

test.describe("Wagered game UX", () => {
  test("shows a clear insufficient funds error when creating a wagered game", async ({ page }) => {
    const username = "user" + Math.floor(Math.random() * 1_000_000);
    const password = "pwd_for_" + username;

    // create a new account
    await page.goto("/login");
    await page.getByRole("button", { name: "Create New Account" }).click();
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm Password").fill(password);
    await page.getByRole("button", { name: "Sign Up" }).click();
    await page.waitForURL("/");

    // try to create a wagered game above the default balance
    await configureWageredNimGame(page, "51");

    await expect(page.getByText("You don't have enough coins to make that wager.")).toBeVisible();
  });

  test("shows a clear insufficient funds error when joining a wagered game", async ({
    browser,
  }) => {
    const username1 = "user" + Math.floor(Math.random() * 1_000_000);
    const password1 = "pwd_for_" + username1;
    const username2 = "user" + Math.floor(Math.random() * 1_000_000);
    const password2 = "pwd_for_" + username2;

    const userContext1 = await browser.newContext();
    const userContext2 = await browser.newContext();
    const page1 = await userContext1.newPage();
    const page2 = await userContext2.newPage();

    try {
      // create two new accounts
      await page1.goto("/login");
      await page1.getByRole("button", { name: "Create New Account" }).click();
      await page1.getByLabel("Username").fill(username1);
      await page1.getByLabel("Password", { exact: true }).fill(password1);
      await page1.getByLabel("Confirm Password").fill(password1);
      await page1.getByRole("button", { name: "Sign Up" }).click();
      await page1.waitForURL("/");

      await page2.goto("/login");
      await page2.getByRole("button", { name: "Create New Account" }).click();
      await page2.getByLabel("Username").fill(username2);
      await page2.getByLabel("Password", { exact: true }).fill(password2);
      await page2.getByLabel("Confirm Password").fill(password2);
      await page2.getByRole("button", { name: "Sign Up" }).click();
      await page2.waitForURL("/");

      // user 2 spends entire balance by creating a wagered game
      await configureWageredNimGame(page2, "50");
      await expect(page2.getByRole("button", { name: "Continue" })).toBeVisible();
      await page2.getByRole("button", { name: "Continue" }).click();
      await page2.waitForURL(/\/game\/(?!new).+/);

      // user 1 creates a wagered game with same amount
      await configureWageredNimGame(page1, "50");
      await expect(page1.getByRole("button", { name: "Continue" })).toBeVisible();
      await page1.getByRole("button", { name: "Continue" }).click();
      await page1.waitForURL(/\/game\/(?!new).+/);
      const gameUrl = page1.url();
      const gamePath = new URL(gameUrl).pathname;
      const gameId = gamePath.split("/game/")[1];

      // user 2 tries to join user 1's wagered game and sees an insufficient funds error
      await page2.getByRole("link", { name: "Games" }).click();
      await page2.waitForURL("/games");

      const user1GameLink = page2.locator(`a[href="/game/${gameId}"]`);
      await expect(user1GameLink).toBeVisible({ timeout: 20000 });
      await user1GameLink.click();

      await expect(page2.getByRole("button", { name: "Join Game" })).toBeVisible({
        timeout: 15000,
      });
      await page2.getByRole("button", { name: "Join Game" }).click();
      const joinConfirm = page2.getByRole("button", { name: "Continue" });
      if (await joinConfirm.isVisible()) {
        await joinConfirm.click();
      }
      await expect(
        page2.getByText("You don't have enough coins to join this wagered game."),
      ).toBeVisible({ timeout: 15000 });
    } finally {
      await Promise.allSettled([userContext1.close(), userContext2.close()]);
    }
  });
});
