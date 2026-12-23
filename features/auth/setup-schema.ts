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

/**
 * The setup form's full contract: the credential rules plus the
 * confirm-password field (D-27 — guards against a typo locking the single
 * admin out with no email recovery). Confirm runs client-side live
 * validation and the same contract re-validates server-side.
 */
export const setupFormSchema = adminCredentialsSchema
  .extend({
    confirmPassword: z.string().min(1),
  })
  .refine((value) => value.password === value.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });
