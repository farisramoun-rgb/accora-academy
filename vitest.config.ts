import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";
import { config } from "dotenv";

// Load the dedicated test database URL (isolated Neon schema) into the test process env.
const testEnv = config({ path: ".env.test" }).parsed ?? {};

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    env: testEnv,
    include: ["**/*.test.ts"],
    // Service tests share one real database; run files serially to avoid cross-talk.
    fileParallelism: false,
  },
});
