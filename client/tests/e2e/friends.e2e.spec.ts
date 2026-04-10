import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { logInUser } from "./testUtils.ts";

async function signUpUser(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Create New Account" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm Password").fill(password);
  await page.getByRole("button", { name: "Sign Up" }).click();
  await page.waitForURL("/");
}

async function openFriendsPage(page: Page) {
  await page.getByRole("link", { name: "Friends" }).click();
  await page.waitForURL("/friends");
  await expect(page.getByRole("heading", { name: "Friends" })).toBeVisible();
}

function buildRandomUser() {
  const username = `friend_${Math.floor(Math.random() * 2_000_000)}`;
  return { username, password: `pwd_for_${username}` };
}

test.describe("Friends system", () => {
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

  test("can send a friend request and see it in outgoing", async () => {
    const { username, password } = buildRandomUser();

    await signUpUser(page1, username, password);
    await openFriendsPage(page1);

    await page1.getByPlaceholder("Username").fill("user3");
    await page1.getByRole("button", { name: "Send" }).click();

    await expect(page1.getByText("Friend request sent")).toBeVisible();

    await page1.getByRole("button", { name: "Outgoing Requests" }).click();
    await expect(page1.getByRole("link", { name: "user3" })).toBeVisible();
  });

  test("can decline a friend request and see it removed from incoming", async () => {
    const { username, password } = buildRandomUser();

    await signUpUser(page1, username, password);
    await openFriendsPage(page1);
    await page1.getByPlaceholder("Username").fill("user3");
    await page1.getByRole("button", { name: "Send" }).click();
    await expect(page1.getByText("Friend request sent")).toBeVisible();

    await logInUser(page2, "user3", "pwd3333");
    await openFriendsPage(page2);
    await page2.getByRole("button", { name: "Requests", exact: true }).click();

    const incomingRequestRow = page2
      .getByRole("listitem")
      .filter({ has: page2.getByRole("link", { name: username }) });

    await expect(incomingRequestRow).toBeVisible();
    await incomingRequestRow.getByRole("button", { name: "Decline" }).click();
    await expect(page2.getByText("Friend request declined")).toBeVisible();

    // The declined request should no longer appear in incoming
    await expect(page2.getByRole("link", { name: username })).not.toBeVisible();
  });

  test("shows an error when sending a request to a non-existent user", async () => {
    const { username, password } = buildRandomUser();
    await signUpUser(page1, username, password);
    await openFriendsPage(page1);

    await page1.getByPlaceholder("Username").fill("definitelyNotAUser12345");
    await page1.getByRole("button", { name: "Send" }).click();

    await expect(page1.getByText("User not found")).toBeVisible();
  });

  test("shows an error when submitting an empty username", async () => {
    const { username, password } = buildRandomUser();
    await signUpUser(page1, username, password);
    await openFriendsPage(page1);

    // Leave the input empty and click Send
    await page1.getByRole("button", { name: "Send" }).click();

    await expect(page1.getByText("Enter a username to send a request")).toBeVisible();
  });

  test("shows an error when sending a duplicate friend request", async () => {
    const { username, password } = buildRandomUser();
    await signUpUser(page1, username, password);
    await openFriendsPage(page1);

    await page1.getByPlaceholder("Username").fill("user3");
    await page1.getByRole("button", { name: "Send" }).click();
    await expect(page1.getByText("Friend request sent")).toBeVisible();

    await page1.getByPlaceholder("Username").fill("user3");
    await page1.getByRole("button", { name: "Send" }).click();

    await expect(page1.getByText("A pending request already exists")).toBeVisible();
  });

  test("can accept a friend request and see the friend", async () => {
    const { username, password } = buildRandomUser();

    await signUpUser(page1, username, password);

    await openFriendsPage(page1);
    await page1.getByPlaceholder("Username").fill("user3");
    await page1.getByRole("button", { name: "Send" }).click();
    await expect(page1.getByText("Friend request sent")).toBeVisible();

    await logInUser(page2, "user3", "pwd3333");
    await openFriendsPage(page2);
    await page2.getByRole("button", { name: "Requests", exact: true }).click();

    const incomingRequestRow = page2
      .getByRole("listitem")
      .filter({ has: page2.getByRole("link", { name: username }) });

    await expect(incomingRequestRow).toBeVisible();
    await incomingRequestRow.getByRole("button", { name: "Accept" }).click();
    await expect(page2.getByText("Friend request accepted")).toBeVisible();

    await page2.getByRole("button", { name: "Friends" }).click();
    await expect(page2.getByRole("cell", { name: username })).toBeVisible();
  });
});
