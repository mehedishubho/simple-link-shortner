import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["tests/**/*.test.ts"],
          testTimeout: 20_000,
        },
      },
      {
        plugins: [react()],
        test: {
          name: "jsdom",
          environment: "jsdom",
          include: ["tests/**/*.test.tsx"],
          setupFiles: ["tests/setup.ts"],
        },
      },
    ],
  },
  resolve: {
    alias: {
      "@": rootDir,
      // Node tests import @/db, which carries the server-only import guard.
      // Without a react-server condition the guard throws, so tests resolve
      // it to the package's own empty module — the same thing Next.js does
      // for server bundles.
      "server-only": path.join(rootDir, "node_modules/server-only/empty.js"),
    },
  },
});
