/**
 * Standalone auth layout (D-07): no app header/nav — an unauthenticated
 * visitor is shown nothing they cannot use. The brand wordmark sits above
 * the centered card (D-25) and every page under it inherits the root
 * ThemeProvider (D-17).
 */
import type { ReactNode } from "react";

export default function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-16">
      <p className="mb-6 text-base font-semibold">Simple Link Shortner</p>
      {children}
    </div>
  );
}
