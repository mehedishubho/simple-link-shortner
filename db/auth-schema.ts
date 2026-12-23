// TEMPORARY Task 1 placeholder — mirrors Better Auth's canonical PostgreSQL
// user table (uuid id, DB-generated) so `db/schema.ts`'s links.userId foreign
// key and the typecheck resolve before the Better Auth CLI runs.
// Task 3 REPLACES this file via `pnpm dlx auth@latest generate` — never edit
// it by hand after that.
import { sql } from "drizzle-orm";
import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const user = pgTable("user", {
  id: uuid("id")
    .default(sql`pg_catalog.gen_random_uuid()`)
    .primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  role: text("role"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
