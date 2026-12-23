"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { setupFormSchema } from "@/features/auth/setup-schema";
import { auth } from "./auth";
import { getSession } from "./session";
import { adminExists, createFirstAdmin } from "./setup-service";

export type SetupState = {
  error?: "validation" | "create";
  fieldErrors?: Record<string, string[]>;
};

function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.join(".") || "form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}

/**
 * The setup form's server action. The step ORDER is the security contract:
 *
 * 1. A signed-in visitor never re-enters setup (D-05 semantics).
 * 2. Once any admin exists the setup path is closed for POST exactly as the
 *    page closes it for GET (D-13, Pitfall 5) — no signup-equivalent route
 *    survives (T-01-08).
 * 3. The untrusted form payload is Zod-validated server-side (T-01-11).
 * 4. Creation goes through the race-safe service — acting user identity is
 *    never read from the payload (AUTH-03).
 * 5. The admin is signed in immediately so the session cookie lands in this
 *    response via nextCookies() (D-12).
 */
export async function setupAction(
  _prevState: SetupState,
  formData: FormData,
): Promise<SetupState> {
  const session = await getSession();
  if (session) redirect("/dashboard");

  if (await adminExists()) redirect("/sign-in");

  const parsed = setupFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "validation", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }

  const result = await createFirstAdmin({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (!result.ok) {
    if (result.reason === "already-setup") redirect("/sign-in");
    return { error: "create" };
  }

  try {
    await auth.api.signInEmail({
      body: { email: parsed.data.email, password: parsed.data.password },
      headers: await headers(),
    });
  } catch {
    // The account exists but this sign-in failed — the sign-in screen can
    // retry; never present the half-created state as an error (D-30).
    redirect("/sign-in");
  }

  redirect("/dashboard");
}
