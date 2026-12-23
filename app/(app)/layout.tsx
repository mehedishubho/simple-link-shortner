import type { ReactNode } from "react";
import { getSession } from "@/features/auth/server/session";

// Session is read at request time; without this the cacheComponents build fails.
export const instant = false;

/**
 * Protected shell layout. The session read here is a UX-level gate only —
 * every page, server action and service re-verifies the session itself
 * (Pitfall 3; AGENTS.md §4: never the authorization boundary).
 *
 * The layout deliberately does NOT redirect signed-out visitors: it would
 * win the render race against the pages' requireUser() and the silent
 * redirect would lose its callbackUrl return path (D-08's
 * return-to-requested-page contract). Pages own the redirect.
 * Plans 04/05 add the header and footer here.
 */
export default async function AppLayout({
  children,
}: {
  children: ReactNode;
}) {
  await getSession();
  return <div className="flex-1 flex flex-col">{children}</div>;
}
