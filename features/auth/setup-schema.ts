import { z } from "zod";

/**
 * Admin credential rules shared by the server service and the client setup
 * form. Pure Zod 4 — deliberately no server-only import — so the client
 * bundle validates live against the same contract the server enforces.
 * D-11: the setup screen's password floor is 12 characters; Better Auth's
 * own floor stays 8.
 */
export const adminCredentialsSchema = z.object({
  email: z.email({ error: "Enter a valid email address." }),
  password: z.string().min(12, {
    error: "Password must be at least 12 characters.",
  }),
});
