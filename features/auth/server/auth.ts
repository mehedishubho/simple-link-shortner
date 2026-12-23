import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/auth-schema";
import * as schema from "@/db/schema";
import { env } from "@/lib/env";

/**
 * Single-admin Better Auth server instance.
 * - Sign-up endpoints are disabled: the one admin is created through the
 *   first-run setup screen's server-side `auth.api.createUser` (Plan 03),
 *   which never checks disableSignUp.
 * - Rate limiting stays at framework defaults (enabled in production, with
 *   the built-in stricter rule for /sign-in/email) — the T-01-03 mitigation.
 *   Explicitly setting enabled:true would also throttle local Vitest and
 *   Playwright sign-in runs.
 * - IP tracking is disabled: no raw IP is persisted anywhere (T-01-04,
 *   research Open Question 1 resolution).
 * - CSRF/origin checks stay enabled (never disableCSRFCheck).
 */
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { ...schema, user, session, account, verification },
  }),
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  session: {
    // D-10: the admin session lasts 7 days, refreshed once a day.
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    database: {
      // UUID primary keys so auth ids match the app schema (links.user_id is
      // uuid) — with the default text ids the uuid->text foreign key cannot
      // be created in PostgreSQL.
      generateId: "uuid",
    },
    ipAddress: {
      disableIpTracking: true,
    },
  },
  // nextCookies() MUST be the last plugin or server-action sign-out will
  // not clear cookies.
  plugins: [admin(), nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
