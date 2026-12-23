import { expect, test } from "@playwright/test";
import { ensureAdminAccount, resetAuthTables } from "./helpers";

// Saved after the UI sign-in so the "while signed in" tests share the
// session across their fresh contexts (workers: 1 keeps the order).
const ADMIN_STORAGE_STATE = "test-results/setup-admin-state.json";

test.beforeAll(resetAuthTables);

test.describe("on an empty database", () => {
  test("first visit on an empty database routes / to /setup", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/setup$/);
    await expect(
      page.getByRole("heading", { name: "Set up Simple Link Shortner" }),
    ).toBeVisible();
    await expect(page.getByText("Must be at least 12 characters.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue("");
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("Confirm password")).toHaveValue("");
  });
});

test.describe("creating the admin", () => {
  test("creating the admin signs in and lands on the dashboard", async ({ page }) => {
    const created = await ensureAdminAccount(page);
    expect(created).toBe(true);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Your links" })).toBeVisible();
    await expect(
      page.getByText("No links yet — create your first link."),
    ).toBeVisible();
    await expect(page).toHaveTitle("My links — Simple Link Shortner");

    // Share the session with the following signed-in tests.
    await page.context().storageState({ path: ADMIN_STORAGE_STATE });
  });
});

test.describe("while signed in", () => {
  test.use({ storageState: ADMIN_STORAGE_STATE });

  test("/ aliases to /dashboard while signed in", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});

test.describe("signed out again", () => {
  test("/setup after setup behaves as if it never existed", async ({ page }) => {
    // Signed out, with an admin present: the one-time setup path is closed
    // (D-13) — GET behaves as if the page never existed. (Signed in, D-05
    // sends /setup to /dashboard instead — asserted live in Task 2.)
    await page.goto("/setup");
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("signed-out /dashboard redirects to sign-in with a return path", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Fdashboard$/);
    await context.close();
  });
});
