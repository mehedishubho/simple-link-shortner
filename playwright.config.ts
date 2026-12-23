import { defineConfig, devices } from "@playwright/test";

/**
 * Sequential by contract (Phase 1): the specs share one dev database and
 * one admin account, so tests run one at a time against a single worker.
 * Phase 5 adds the mobile/a11y projects.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
