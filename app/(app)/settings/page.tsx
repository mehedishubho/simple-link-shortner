import type { Metadata } from "next";
import { requireUser } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "Settings" };

// Session is read at request time; without this the cacheComponents build fails.
export const instant = false;

/**
 * Protected stub (D-21): exists so the protected-route redirect criterion
 * covers it; real settings arrive in Phase 4.
 */
export default async function SettingsPage() {
  await requireUser("/settings");

  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4">
      <h1 className="text-xl font-semibold">Settings</h1>
      <p className="text-muted-foreground">Settings arrive in Phase 4.</p>
    </main>
  );
}
