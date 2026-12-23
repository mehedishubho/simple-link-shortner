import { sql } from "drizzle-orm";
import {
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

/**
 * App-owned tables. Every timestamp is timestamptz. No column anywhere in
 * these tables stores an IP address (project privacy posture).
 */

export const links = pgTable(
  "links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    // Explicit constraint name: Postgres's default for an inline UNIQUE is
    // links_code_key; the migration contract expects links_code_unique.
    code: text("code").notNull().unique("links_code_unique"),
    destinationUrl: text("destination_url").notNull(),
    title: text("title"),
    status: text("status", { enum: ["active", "inactive"] })
      .notNull()
      .default("active"),
    createdDomain: text("created_domain").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (table) => [
    index("links_user_id_created_at_idx").on(
      table.userId,
      table.createdAt.desc(),
    ),
  ],
);

export const linkVisitors = pgTable(
  "link_visitors",
  {
    linkId: uuid("link_id")
      .notNull()
      .references(() => links.id),
    visitorHash: text("visitor_hash").notNull(),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (table) => [
    primaryKey({ columns: [table.linkId, table.visitorHash] }),
    index("link_visitors_link_id_last_seen_at_idx").on(
      table.linkId,
      table.lastSeenAt,
    ),
  ],
);

export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});
