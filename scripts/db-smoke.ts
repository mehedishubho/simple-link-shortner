import "dotenv/config";
import { pool } from "@/db";

/**
 * DB smoke check — run with `pnpm exec tsx scripts/db-smoke.ts`.
 * Proves the module-scope pool connects and reports its tuned max.
 * (Plain CJS-interpreted TS here: no "type": "module" in package.json, so no
 * top-level await — wrapped in an async main.)
 */
async function main(): Promise<void> {
  const result = await pool.query<{ ok: number }>("SELECT 1 AS ok");

  console.log(`ok ${result.rows[0]?.ok}`);
  console.log(`max ${pool.options.max}`);

  await pool.end();
}

void main();
