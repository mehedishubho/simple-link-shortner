import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/db";

// Live-PostgreSQL proof of the roadmap's provision-from-empty criterion:
// these assertions run against the real server after `pnpm db:migrate`.
afterAll(async () => {
  await pool.end();
});

describe("migrate-from-empty provisioning", () => {
  it("schema public holds exactly the eight product tables", async () => {
    // Partition children (e.g. click_events_2026_12) are real tables in
    // information_schema.tables but are not separate product tables, so
    // they are excluded via pg_class.relispartition.
    const result = await pool.query<{ table_name: string }>(
      `SELECT t.table_name
         FROM information_schema.tables t
         JOIN pg_class c
           ON c.relname = t.table_name
          AND c.relnamespace = 'public'::regnamespace
        WHERE t.table_schema = 'public'
          AND c.relispartition = false
        ORDER BY t.table_name`,
    );
    const names = result.rows.map((row) => row.table_name);
    expect(names).toEqual(
      [
        "account",
        "app_settings",
        "click_events",
        "link_visitors",
        "links",
        "session",
        "user",
        "verification",
      ].sort(),
    );
  });

  it("records exactly 2 applied migrations in the drizzle journal table", async () => {
    const result = await pool.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations`,
    );
    expect(result.rows[0]?.count).toBe(2);
  });

  it("click_events is a partitioned table with exactly one attached partition", async () => {
    const relkind = await pool.query<{ relkind: string }>(
      `SELECT relkind FROM pg_class WHERE relname = 'click_events'`,
    );
    expect(relkind.rows[0]?.relkind).toBe("p");

    const partitions = await pool.query<{ count: number }>(
      `SELECT count(*)::int AS count
         FROM pg_inherits
        WHERE inhparent = 'click_events'::regclass`,
    );
    expect(partitions.rows[0]?.count).toBe(1);
  });

  it("creates the named indexes and the link_visitors composite PK", async () => {
    const indexes = await pool.query<{ indexname: string }>(
      `SELECT indexname
         FROM pg_indexes
        WHERE indexname IN ('links_code_unique',
                            'click_events_link_id_occurred_at_idx',
                            'link_visitors_pkey')
        ORDER BY indexname`,
    );
    expect(indexes.rows.map((row) => row.indexname)).toEqual([
      "click_events_link_id_occurred_at_idx",
      "link_visitors_pkey",
      "links_code_unique",
    ]);
  });
});
