"use client";

import { useActionState, useState } from "react";
import { setupFormSchema } from "@/features/auth/setup-schema";
import {
  setupAction,
  type SetupState,
} from "@/features/auth/server/setup-action";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: SetupState = {};

function issuesToFieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.join(".") || "form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}

/**
 * First-run setup form (D-27–D-30): three controlled fields, live
 * validation while typing (a field's copy shows only once it is
 * non-empty), a pending state that prevents double-submit, and a
 * retryable server-failure alert that preserves every input.
 */
export function SetupForm() {
  const [state, formAction, isPending] = useActionState(setupAction, INITIAL_STATE);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const liveErrors = (() => {
    const parsed = setupFormSchema.safeParse({ email, password, confirmPassword });
    if (parsed.success) return {};
    return issuesToFieldErrors(parsed.error.issues);
  })();

  // Server-side field errors surface after a failed submit; a non-empty
  // field's live validation takes over as the user edits (D-28).
  const errorFor = (field: string, value: string) => {
    if (value !== "" && liveErrors[field]?.[0]) return liveErrors[field][0];
    return state.fieldErrors?.[field]?.[0];
  };

  const emailError = errorFor("email", email);
  const passwordError = errorFor("password", password);
  const confirmPasswordError = errorFor("confirmPassword", confirmPassword);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error === "create" && (
        <Alert variant="destructive">
          <AlertDescription>
            Couldn&apos;t create your account. Your details are preserved —
            please try again.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? "email-error" : undefined}
        />
        {emailError && (
          <p id="email-error" className="text-sm text-destructive">
            {emailError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={passwordError ? true : undefined}
          aria-describedby={passwordError ? "password-error" : "password-hint"}
        />
        {/* D-28: the rule is visible up front, before the first submit. */}
        <p id="password-hint" className="text-sm text-muted-foreground">
          Must be at least 12 characters.
        </p>
        {passwordError && (
          <p id="password-error" className="text-sm text-destructive">
            {passwordError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="confirmPassword">Confirm password</Label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          aria-invalid={confirmPasswordError ? true : undefined}
          aria-describedby={confirmPasswordError ? "confirm-password-error" : undefined}
        />
        {confirmPasswordError && (
          <p id="confirm-password-error" className="text-sm text-destructive">
            {confirmPasswordError}
          </p>
        )}
      </div>

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Creating account…" : "Create admin account"}
      </Button>
    </form>
  );
}
