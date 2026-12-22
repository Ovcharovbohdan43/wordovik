import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { availableParallelism } from "node:os";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}", "tests/{unit,integration}/**/*.test.{ts,tsx}"],
    setupFiles: ["./tests/setup.ts"],
    testTimeout: 30_000,
    // Every database test starts its own Postgres in WebAssembly: more at once only makes them time out.
    maxWorkers: Math.min(8, availableParallelism()),
    coverage: {
      provider: "v8",
      include: ["src/lib/**", "src/modules/**", "src/content/**", "src/components/theme/**"],
      exclude: ["**/*.test.*", "src/lib/db/schema.ts", "src/lib/auth/client.ts"],
      thresholds: { lines: 80, functions: 80, statements: 80, branches: 70 },
    },
  },
});
