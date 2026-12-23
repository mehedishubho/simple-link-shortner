import type { Metadata } from "next";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "My links" };

// Session is read at request time; without this the cacheComponents build fails.
export const instant = false;

/**
 * Dashboard content area in Phase 1 (D-20): the panel headings and the
 * honest empty state. No stats, no quota panel, no disabled/inert form —
 * links arrive in Phase 2.
 */
export default async function DashboardPage() {
  await requireUser("/dashboard");

  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">
        LINK MANAGEMENT
      </p>
      <h1 className="mt-1 text-xl font-semibold">Your links</h1>
      <Card className="mt-6">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-16 text-center">
          <h2 className="text-sm font-medium text-muted-foreground">No links yet</h2>
          <p className="text-sm text-muted-foreground">
            No links yet — create your first link.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
