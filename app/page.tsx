import { redirect } from "next/navigation";
import { adminExists } from "@/features/auth/server/setup-service";
import { getSession } from "@/features/auth/server/session";

// Session is read at request time; without this the cacheComponents build fails.
export const instant = false;

/**
 * Root entry alias only (D-01, D-02, D-09): a signed-in admin goes to the
 * dashboard; everyone else is routed by whether the one-time setup window
 * is still open. There is no public placeholder page here.
 */
export default async function RootAlias() {
  const session = await getSession();
  if (session) redirect("/dashboard");
  redirect((await adminExists()) ? "/sign-in" : "/setup");
}
