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
    coverage: {
      provider: "v8",
      include: [
        "src/lib/scoring.ts",
        "src/lib/examUtils.ts",
        "src/lib/csv.ts",
        "src/lib/auth.ts",
        "src/services/ai.ts",
        "src/services/passwordReset.ts",
        "src/middleware/csrf.ts",
      ],
      reporter: ["text", "text-summary"],
      thresholds: { statements: 85, branches: 75, functions: 90, lines: 85 },
    },
  },
});
