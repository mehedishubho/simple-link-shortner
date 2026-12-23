import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { account, session, user } from "@/db/auth-schema";
import { auth } from "@/features/auth/server/auth";
import { adminExists, createFirstAdmin } from "@/features/auth/server/setup-service";

/**
 * Live-PostgreSQL proof for the race-safe, retry-safe one-time setup
 * (D-09, D-30, T-01-07) and the closed sign-up path (T-01-08).
 *
 * Guard: the suite runs only against the shared local dev container —
 * truncation is never allowed against a remote database.
 */
const databaseUrl = process.env.DATABASE_URL ?? "";
const isLocalhost = (() => {
  try {
    const { hostname } = new URL(databaseUrl);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
})();

const TEST_EMAIL = "setup-test@example.com";
const OTHER_EMAIL = "setup-test-other@example.com";
const PASSWORD = "correct-horse-battery";

async function countRows(
  table: typeof user | typeof account | typeof session,
): Promise<number> {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(table);
  return row?.count ?? 0;
}

describe.skipIf(!isLocalhost)(
  "setup service (live PostgreSQL — skipped unless the DATABASE_URL host is localhost)",
  () => {
    beforeEach(async () => {
      await db.execute(sql`TRUNCATE TABLE "session", "account", "user" CASCADE`);
    });

    afterAll(async () => {
      await db.execute(sql`TRUNCATE TABLE "session", "account", "user" CASCADE`);
    });

    it("valid input creates exactly one admin user and one credential account", async () => {
      const result = await createFirstAdmin({ email: TEST_EMAIL, password: PASSWORD });
      expect(result).toEqual({ ok: true });

      const users = await db.select().from(user);
      expect(users).toHaveLength(1);
      expect(users[0]?.role).toBe("admin");
      expect(users[0]?.email).toBe(TEST_EMAIL);

      const accounts = await db.select().from(account);
      expect(accounts).toHaveLength(1);
      expect(accounts[0]?.providerId).toBe("credential");
      expect(accounts[0]?.userId).toBe(users[0]?.id);
    });

    it("two concurrent first setups with different emails leave exactly one user", async () => {
      const results = await Promise.all([
        createFirstAdmin({ email: TEST_EMAIL, password: PASSWORD }),
        createFirstAdmin({ email: OTHER_EMAIL, password: PASSWORD }),
      ]);

      expect(results.filter((result) => result.ok)).toHaveLength(1);
      expect(results).toContainEqual({ ok: false, reason: "already-setup" });
      expect(await countRows(user)).toBe(1);
    });

    it("two concurrent same-email setups leave exactly one user and never throw", async () => {
      const results = await Promise.all([
        createFirstAdmin({ email: TEST_EMAIL, password: PASSWORD }),
        createFirstAdmin({ email: TEST_EMAIL, password: PASSWORD }),
      ]);

      expect(results.filter((result) => result.ok)).toHaveLength(1);
      expect(await countRows(user)).toBe(1);
    });

    it("adminExists() is false on an empty database and true after setup", async () => {
      expect(await adminExists()).toBe(false);
      await createFirstAdmin({ email: TEST_EMAIL, password: PASSWORD });
      expect(await adminExists()).toBe(true);
    });

    it("a schema-bypassing call (8-character password) is rejected before any write", async () => {
      await expect(
        createFirstAdmin({ email: TEST_EMAIL, password: "shortpw1" }),
      ).rejects.toThrow();
      expect(await countRows(user)).toBe(0);
    });

    it("signUpEmail is rejected — sign-up is disabled, never a second path", async () => {
      await expect(
        auth.api.signUpEmail({
          body: { email: TEST_EMAIL, password: PASSWORD, name: "Nope" },
        }),
      ).rejects.toThrow();
      expect(await countRows(user)).toBe(0);
    });

    it("signInEmail accepts the setup credentials and rejects wrong ones uniformly", async () => {
      await createFirstAdmin({ email: TEST_EMAIL, password: PASSWORD });

      const signedIn = await auth.api.signInEmail({
        body: { email: TEST_EMAIL, password: PASSWORD },
      });
      expect(signedIn.user.email.toLowerCase()).toBe(TEST_EMAIL);
      expect(JSON.stringify(signedIn)).not.toMatch(/password/i);

      try {
        await auth.api.signInEmail({
          body: { email: TEST_EMAIL, password: "wrong-password-999" },
        });
        throw new Error("signInEmail should have rejected the wrong password");
      } catch (error) {
        const record = error as {
          code?: string;
          message?: string;
          body?: { code?: string; message?: string };
        };
        const haystack = [
          record.code,
          record.message,
          record.body?.code,
          record.body?.message,
        ]
          .filter(Boolean)
          .join(" ");
        expect(haystack).toMatch(/(INVALID_EMAIL_OR_PASSWORD|invalid email or password)/i);
      }
    });
  },
);
