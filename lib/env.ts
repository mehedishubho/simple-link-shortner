import "server-only";
import { z } from "zod";

/**
 * Parsed once at module load so the process fails fast with a named missing
 * key instead of an obscure failure later. Server-only: never import this
 * module from a client component.
 */
const envSchema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
});

export const env = envSchema.parse(process.env);
