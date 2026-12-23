import { execSync } from "node:child_process";
import type { Page } from "@playwright/test";

export const TEST_EMAIL = "admin@example.com";
/** Exactly 16 characters (D-11 floor is 12). */
export const TEST_PASSWORD = "e2e-admin-pass-1";

/**
 * Truncate the auth tables through the guarded dev-only script. tsx needs
 * the react-server condition for the server-only import guards.
 */
export function resetAuthTables(): void {
  execSync("pnpm exec tsx scripts/reset-auth-tables.ts", {
    stdio: "inherit",
    env: { ...process.env, NODE_OPTIONS: "--conditions=react-server" },
  });
}

/**
 * Create the admin account through the real UI when the database is empty.
 * Returns false when an admin already exists (the setup screen redirects
 * to /sign-in in that case) — the sign-in helper arrives in plan 04.
 */
export async function ensureAdminAccount(page: Page): Promise<boolean> {
  await page.goto("/setup");
  if (new URL(page.url()).pathname === "/sign-in") {
    return false;
  }
  await page.getByLabel("Email").fill(TEST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(TEST_PASSWORD);
  await page.getByLabel("Confirm password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Create admin account" }).click();
  await page.waitForURL(/\/dashboard$/);
  return true;
}
