import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SetupForm } from "@/features/auth/components/setup-form";
import { adminExists } from "@/features/auth/server/setup-service";
import { getSession } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "Set up" };

// Session is read at request time; without this the cacheComponents build fails.
export const instant = false;

/**
 * First-run setup (D-09, D-13): a signed-in visitor is sent to the
 * dashboard; once any admin exists this page behaves as if it never
 * existed and redirects to /sign-in.
 */
export default async function SetupPage() {
  if (await getSession()) redirect("/dashboard");
  if (await adminExists()) redirect("/sign-in");

  return (
    <Card className="w-full max-w-[400px]">
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl font-semibold">Set up Simple Link Shortner</h1>
        </CardTitle>
        <CardDescription>
          This one-time screen creates the admin account for your workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <SetupForm />
      </CardContent>
    </Card>
  );
}
