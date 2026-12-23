import "dotenv/config";
import { sql } from "drizzle-orm";
import { db, pool } from "@/db";

/**
 * Dev/e2e ONLY — it deletes every auth row (user, account, session).
 * Refuses to run against any non-localhost database; never point it at a
 * real database. CLAUDE.md §6: scoped and guarded by design.
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  let hostname = "";
  try {
    hostname = new URL(databaseUrl).hostname;
  } catch {
    console.error("Refusing to reset: DATABASE_URL is not a valid URL.");
    process.exit(1);
  }
  if (hostname !== "localhost" && hostname !== "127.0.0.1") {
    console.error(
      `Refusing to reset: DATABASE_URL host is "${hostname}", not localhost.`,
    );
    process.exit(1);
  }

  await db.execute(sql`TRUNCATE TABLE "session", "account", "user" CASCADE`);
  for (const table of ["session", "account", "user"]) {
    const result = await pool.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM "${table}"`,
    );
    console.log(`${table}: ${result.rows[0]?.count ?? 0}`);
  }
  await pool.end();
}

main();
