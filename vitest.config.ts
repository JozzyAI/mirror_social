import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Vitest config for unit tests. Mirrors the `@/*` -> `src/*` path alias from
// tsconfig.json so tests can import application modules the same way the app
// does. Tests run in a Node environment (the mirror library is pure logic with
// no DOM dependency).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
