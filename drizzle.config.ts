import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// db/schema-click-events.ts is deliberately NOT listed here: click_events DDL
// is owned by the custom partition migration (drizzle-kit must never diff it).
export default defineConfig({
  schema: ["./db/schema.ts", "./db/auth-schema.ts"],
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
