import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Integration tests hit a real PostgreSQL; give them room.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Run files sequentially so they never fight over shared seed rows.
    fileParallelism: false,
  },
});
