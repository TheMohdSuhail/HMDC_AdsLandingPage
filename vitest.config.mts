import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": r("./src"),
      "server-only": r("./tests/stubs/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 60000,
    hookTimeout: 60000,
    env: {
      APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      ANALYTICS_TIMEZONE: "Asia/Kolkata",
      RATE_LIMIT_REDIRECT_PER_MINUTE: "10000",
      RATE_LIMIT_TRACK_PER_MINUTE: "10000",
      RATE_LIMIT_ADMIN_PER_MINUTE: "10000",
      RATE_LIMIT_PUBLIC_PER_MINUTE: "10000",
    },
  },
});
