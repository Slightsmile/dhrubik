import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Integration tests hit a real PostgreSQL; give them room.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Run files sequentially in one worker: they share seed rows, and a hosted
    // database (Neon) can run out of connections when every file opens its own
    // Prisma client at the same time.
    fileParallelism: false,
    poolOptions: { forks: { singleFork: true } },
  },
});
