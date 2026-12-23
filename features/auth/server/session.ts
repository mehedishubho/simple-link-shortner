import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

/**
 * Pure session read from an explicit Headers object — the seam tests use
 * without Next's request machinery. Null when signed out.
 */
export async function getSessionFromHeaders(h: Headers) {
  return auth.api.getSession({ headers: h });
}

/**
 * Request-cached session read: React's cache() shares one DB read between a
 * layout and its pages within the same request. Reading headers() here is
 * what makes every gated route dynamic (Pitfall 9).
 */
export const getSession = cache(async () => getSessionFromHeaders(await headers()));

/**
 * requireUser() is the authorization seam every protected page, server
 * action and service entry calls itself (Pitfall 3 — a layout gate is UX,
 * never the boundary). The acting user comes ONLY from the session cookie
 * (AUTH-03); signed-out callers get the silent D-08 redirect with the
 * originally requested path so sign-in can return them to it (AUTH-02).
 */
export async function requireUser(returnTo: string) {
  const session = await getSession();
  if (!session) {
    redirect(`/sign-in?callbackUrl=${encodeURIComponent(returnTo)}`);
  }
  return session;
}
