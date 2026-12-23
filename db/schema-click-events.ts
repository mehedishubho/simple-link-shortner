import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { links } from "./schema";

/**
 * ORM typing for click_events ONLY — this table's DDL is owned by the custom
 * partition migration (drizzle/0001_click_events_partitions/migration.sql) and
 * drizzle-kit must never diff it (it is excluded from drizzle.config.ts).
 * Column mappings here must match that SQL exactly (snake_case columns).
 *
 * The composite PK includes the partition key: PostgreSQL requires the
 * partition key inside every PK/unique constraint.
 */
export const clickEvents = pgTable(
  "click_events",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity(),
    linkId: uuid("link_id")
      .notNull()
      .references(() => links.id),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    visitorHash: text("visitor_hash"),
    isBot: boolean("is_bot").notNull().default(false),
    referrer: text("referrer"),
  },
  (table) => [
    primaryKey({ columns: [table.id, table.occurredAt] }),
    index("click_events_link_id_occurred_at_idx").on(
      table.linkId,
      table.occurredAt,
    ),
  ],
);
