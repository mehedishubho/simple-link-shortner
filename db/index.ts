import "server-only";
import { defineRelations } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as authSchema from "./auth-schema";
import { clickEvents } from "./schema-click-events";
import * as schema from "./schema";

/**
 * THE single module-scope pool for the whole app. Never create a Pool per
 * request or per route — every Drizzle access in the codebase goes through
 * `db` (or `pool` for scripts/tests).
 */
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 5_000,
});

// RQBv2 (drizzle-orm 1.0-rc): tables register through defineRelations —
// relations are auto-inferred from the schema's foreign keys. The Better Auth
// CLI generates `authRelations` as a defineRelationsPart, which must be
// spread AFTER the full defineRelations entries.
const { authRelations, ...authTables } = authSchema;
const relations = {
  ...defineRelations({ ...schema, ...authTables, clickEvents }),
  ...authRelations,
};

export const db = drizzle({
  client: pool,
  relations,
});
