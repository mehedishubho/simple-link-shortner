import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { adminCredentialsSchema } from "@/features/auth/setup-schema";
import { auth } from "./auth";

export type CreateFirstAdminResult =
  | { ok: true }
  | { ok: false; reason: "already-setup" | "create-failed" };

/**
 * One-time guard read: any user at all means setup is over (D-13). A plain
 * Drizzle count — no auth-API session semantics needed.
 */
export async function adminExists(): Promise<boolean> {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(user);
  return (row?.count ?? 0) > 0;
}

/**
 * PostgreSQL unique-violation code — the DB backstop for a same-email race.
 * Better Auth may surface the driver error directly or as a cause, so both
 * layers are checked.
 */
function isUniqueViolation(error: unknown): boolean {
  const layers = [error, (error as { cause?: unknown } | null)?.cause];
  return layers.some((layer) => (layer as { code?: string } | null)?.code === "23505");
}

/**
 * Race-safe, retry-safe one-time admin creation (D-09, D-30, T-01-07).
 *
 * Concurrency: the transaction-scoped advisory lock serializes concurrent
 * first-time setups; the count-check runs inside the lock; `user.email`
 * UNIQUE is the DB backstop. The lock flavor was chosen over a claimed
 * guard-row deliberately: PostgreSQL releases a transaction-scoped lock on
 * commit/rollback/connection loss, so a crash between the guard and the
 * create can never leave a permanent "setup done" marker with no admin —
 * that lock-out would be unrecoverable in an app with no recovery flow.
 *
 * Retry-safety: the transaction writes nothing itself; the admin is created
 * through Better Auth's server API (never SQL), so a failure rolls back and
 * releases the lock with nothing persisted — a retry simply re-enters the
 * same guarded sequence.
 */
export async function createFirstAdmin(input: {
  email: string;
  password: string;
}): Promise<CreateFirstAdminResult> {
  // A schema-bypassing call is a programming-contract violation — reject
  // before any write (D-30's retry path stays clean).
  const parsed = adminCredentialsSchema.safeParse(input);
  if (!parsed.success) {
    throw parsed.error;
  }

  try {
    return await db.transaction(async (tx) => {
      // 1. Serialize concurrent first-time setups.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('gshort:setup'))`);

      // 2. One-time guard, evaluated inside the lock: any user means the
      //    setup window is closed (D-13).
      const [row] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(user);
      if ((row?.count ?? 0) > 0) {
        return { ok: false as const, reason: "already-setup" as const };
      }

      // 3. Create through Better Auth's API — hashing and the credential
      //    account row are written by the framework itself (D-09).
      try {
        await auth.api.createUser({
          body: {
            email: parsed.data.email,
            password: parsed.data.password,
            name: "Admin",
            role: "admin",
          },
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          return { ok: false as const, reason: "already-setup" as const };
        }
        return { ok: false as const, reason: "create-failed" as const };
      }

      return { ok: true as const };
    });
  } catch (error) {
    // The transaction itself failed (lock wait, connection loss) — nothing
    // was persisted, so this stays a retryable outcome (D-30).
    if (isUniqueViolation(error)) {
      return { ok: false, reason: "already-setup" };
    }
    return { ok: false, reason: "create-failed" };
  }
}
