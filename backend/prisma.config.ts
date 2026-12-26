import { existsSync } from "node:fs";
import { defineConfig, env } from "prisma/config";

// The config file is evaluated before Prisma reads backend/.env, so load it here.
// Variables provided by the host platform take precedence.
if (existsSync(".env")) {
  try {
    process.loadEnvFile(".env");
  } catch {
    // A malformed .env surfaces through env() below with a clear message.
  }
}

// Prisma CLI configuration (migrate / generate / db seed).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: { url: env("DATABASE_URL") },
});
