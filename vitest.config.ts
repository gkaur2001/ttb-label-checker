import { defineConfig } from "vitest/config";

// resolve.tsconfigPaths lets tests use the `@/` import alias from tsconfig
// (native in current Vite — no plugin needed).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts", "app/**/*.test.ts"],
  },
});
