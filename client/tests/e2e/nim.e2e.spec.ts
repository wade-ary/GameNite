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
  test("should support creating a new Nim game and having a second user join it", async () => {
    await createAndLoadGame(page1, page2, "nim", false, true);
  });
});

test.describe("The game of Nim", () => {
  let username1: string;

  test.beforeEach(async () => {
    username1 = await createAndLoadGame(page1, page2, "nim", false, false);
  });

  async function getRemaining(page: Page) {
    const text = await page.getByText(/There are \d+ object/).textContent();
    if (!text) {
      throw new Error("Unable to read remaining object count.");
    }
    const match = text.match(/There are (\d+) object/);
    if (!match) {
      throw new Error(`Unexpected remaining text: ${text}`);
    }
    return Number.parseInt(match[1], 10);
  }

  async function getAbilityType(page: Page) {
    await page.waitForSelector(
      'button:has-text("Pass"), button:has-text("Add 1"), button:has-text("Take 4")',
    );
    if (await page.getByRole("button", { name: "Pass" }).isVisible()) {
      return "passTurn" as const;
    }
    if (await page.getByRole("button", { name: "Add 1" }).isVisible()) {
      return "add1To3" as const;
    }
    if (await page.getByRole("button", { name: "Take 4" }).isVisible()) {
      return "removeUpTo5" as const;
    }
    return null;
  }

  test("should start player 1 with enabled buttons and player 2 with disabled buttons", async () => {
    await expect(page1.getByRole("button", { name: "Take one" })).toBeEnabled();
    await expect(page1.getByRole("button", { name: "Take two" })).toBeEnabled();
    await expect(page1.getByRole("button", { name: "Take three" })).toBeEnabled();

    await expect(page2.getByRole("button", { name: "Take one" })).toBeDisabled();
    await expect(page2.getByRole("button", { name: "Take two" })).toBeDisabled();
    await expect(page2.getByRole("button", { name: "Take three" })).toBeDisabled();
  });

  test("shows special abilities and keeps them disabled for the non-active player", async () => {
    const ability1 = await getAbilityType(page1);
    const ability2 = await getAbilityType(page2);

    expect(ability1).not.toBeNull();
    expect(ability2).not.toBeNull();

    const ability2Button =
      ability2 === "passTurn"
        ? page2.getByRole("button", { name: "Pass" })
        : ability2 === "add1To3"
          ? page2.getByRole("button", { name: "Add 1" })
          : page2.getByRole("button", { name: "Take 4" });

    await expect(ability2Button).toBeDisabled();
  });

  test("allows using a special ability once and applies its effect", async () => {
    const abilityType = await getAbilityType(page1);
    expect(abilityType).not.toBeNull();

    const startRemaining = await getRemaining(page1);

    if (abilityType === "passTurn") {
      await page1.getByRole("button", { name: "Pass" }).click();
      await expect(
        page1.getByText(`There are ${startRemaining} objects left in the pile.`),
      ).toBeVisible();
    }

    if (abilityType === "add1To3") {
      await page1.getByRole("button", { name: "Add 3" }).click();
      await expect(
        page1.getByText(`There are ${startRemaining + 3} objects left in the pile.`),
      ).toBeVisible();
    }

    if (abilityType === "removeUpTo5") {
      await page1.getByRole("button", { name: "Take 5" }).click();
      await expect(
        page1.getByText(`There are ${startRemaining - 5} objects left in the pile.`),
      ).toBeVisible();
    }

    await expect(page2.getByRole("button", { name: "Take one" })).toBeEnabled();
    await page2.getByRole("button", { name: "Take one" }).click();

    if (abilityType === "passTurn") {
      await expect(page1.getByRole("button", { name: "Pass" })).toBeDisabled();
    }
    if (abilityType === "add1To3") {
      await expect(page1.getByRole("button", { name: "Add 1" })).toBeDisabled();
    }
    if (abilityType === "removeUpTo5") {
      await expect(page1.getByRole("button", { name: "Take 4" })).toBeDisabled();
    }
  });

  test("supports a playthrough with player 2 winning", async () => {
    await page1.getByRole("button", { name: "Take three" }).click(); // 18 left
    await page2.getByRole("button", { name: "Take three" }).click(); // 15 left
    await page1.getByRole("button", { name: "Take three" }).click(); // 12 left
    await page2.getByRole("button", { name: "Take three" }).click(); // 9 left
    await page1.getByRole("button", { name: "Take three" }).click(); // 6 left
    await page2.getByRole("button", { name: "Take two" }).click(); // 4 left
    await page1.getByRole("button", { name: "Take two" }).click(); // 2 left

    await expect(page2.getByRole("button", { name: "Take three" })).toBeDisabled();
    await expect(page2.getByRole("button", { name: "Take two" })).toBeEnabled();
    await page2.getByRole("button", { name: "Take one" }).click(); // 1 left

    await expect(page2.getByRole("button", { name: "Take three" })).toBeDisabled();
    await expect(page2.getByRole("button", { name: "Take two" })).toBeDisabled();
    await page1.getByRole("button", { name: "Take one" }).click(); // 0 left

    await expect(
      page2.getByText(`The game is over: you won by forcing ${username1} to take the last object.`),
    ).toBeVisible();
  });
});
