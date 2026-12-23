import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { session as sessionTable, user } from "@/db/auth-schema";
import { auth } from "@/features/auth/server/auth";
import { createFirstAdmin } from "@/features/auth/server/setup-service";
import { getSessionFromHeaders, requireUser } from "@/features/auth/server/session";

/**
 * Server-side session proofs (AUTH-02, AUTH-03, AUTH-04 server half):
 * identity comes only from the session cookie, requireUser redirects
 * signed-out callers with a return path, and sign-out really deletes the
 * session row. Runs against the live dev container only — truncation is
 * never allowed against a remote database.
 */

// The mocked next/headers hands this mutable Headers object to the helpers.
const mockHeaders = new Headers();

vi.mock("next/headers", () => ({
  headers: async () => mockHeaders,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const databaseUrl = process.env.DATABASE_URL ?? "";
const isLocalhost = (() => {
  try {
    const { hostname } = new URL(databaseUrl);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
})();

const TEST_EMAIL = "session-test@example.com";
const PASSWORD = "correct-horse-battery";

function cookiesFromResponse(response: Response): Headers {
  const cookieHeader = response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
  return new Headers({ cookie: cookieHeader });
}

async function signInCookieHeaders(email: string, password: string): Promise<Headers> {
  const response = await auth.api.signInEmail({
    body: { email, password },
    asResponse: true,
  });
  return cookiesFromResponse(response);
}

describe.skipIf(!isLocalhost)(
  "session helpers (live PostgreSQL — skipped unless the DATABASE_URL host is localhost)",
  () => {
    beforeEach(async () => {
      for (const key of [...mockHeaders.keys()]) {
        mockHeaders.delete(key);
      }
      await db.execute(sql`TRUNCATE TABLE "session", "account", "user" CASCADE`);
    });

    afterAll(async () => {
      await db.execute(sql`TRUNCATE TABLE "session", "account", "user" CASCADE`);
    });

    it("getSessionFromHeaders returns null with empty headers", async () => {
      expect(await getSessionFromHeaders(new Headers())).toBeNull();
    });

    it("client-supplied identity headers never yield a session (AUTH-03)", async () => {
      const forged = new Headers({
        "x-user-id": "forged-id",
        "x-session-token": "forged-token",
        "x-userId": "forged-id",
      });
      expect(await getSessionFromHeaders(forged)).toBeNull();
    });

    it("requireUser redirects signed-out callers to sign-in with the return path", async () => {
      await expect(requireUser("/dashboard")).rejects.toThrow(
        "REDIRECT:/sign-in?callbackUrl=%2Fdashboard",
      );
    });

    it("a signed-in cookie resolves exactly the admin that was created", async () => {
      await createFirstAdmin({ email: TEST_EMAIL, password: PASSWORD });
      const [admin] = await db.select().from(user);

      const cookieHeaders = await signInCookieHeaders(TEST_EMAIL, PASSWORD);

      const sessionData = await getSessionFromHeaders(cookieHeaders);
      expect(sessionData?.user.id).toBe(admin?.id);
      expect(sessionData?.user.email.toLowerCase()).toBe(TEST_EMAIL);

      // requireUser reads the session through next/headers — sync the
      // signed-in cookie into the mocked request headers first.
      for (const [key, value] of cookieHeaders) {
        mockHeaders.set(key, value);
      }

      const required = await requireUser("/dashboard");
      expect(required.user.id).toBe(admin?.id);
    });

    it("signOut deletes the session server-side and the old cookie resolves nothing (AUTH-04)", async () => {
      await createFirstAdmin({ email: TEST_EMAIL, password: PASSWORD });
      const cookieHeaders = await signInCookieHeaders(TEST_EMAIL, PASSWORD);
      expect(await getSessionFromHeaders(cookieHeaders)).not.toBeNull();

      await auth.api.signOut({ headers: cookieHeaders });

      expect(await getSessionFromHeaders(cookieHeaders)).toBeNull();
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(sessionTable);
      expect(row?.count ?? 0).toBe(0);
    });

    it("a guarded action ignores a client-supplied userId payload while unauthenticated", async () => {
      // The forged payload must remain unread: AUTH-03's proof is that the
      // action consults only the session cookie.
      const guardedAction = async (
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        _payload: { userId?: string },
      ) => {
        await requireUser("/dashboard");
        return "ok";
      };
      await expect(guardedAction({ userId: "forged" })).rejects.toThrow(
        "REDIRECT:/sign-in?callbackUrl=%2Fdashboard",
      );
    });
  },
);
