/**
 * Docker-free local PostgreSQL for development.
 *
 *   npm run db:local
 *
 * Runs real PostgreSQL 17 binaries (shipped by the @embedded-postgres/* npm
 * packages) in backend/.pgdata on localhost:5432 — the same URL as
 * backend/.env.example. Data persists between runs. Press Ctrl+C to stop.
 *
 * Works from elevated Windows shells too: pg_ctl re-launches itself with a
 * restricted token, which plain `postgres.exe` refuses to do.
 *
 * If you already run Postgres (Docker, Neon, local install), you don't need this.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const USER = process.env.PGUSER || "dhrubik";
const PASSWORD = process.env.PGPASSWORD || "dhrubik";
const DATABASE = process.env.PGDATABASE || "dhrubik_bcs";
const PORT = Number(process.env.PGPORT || 5432);
const DATA_DIR = resolve(process.cwd(), ".pgdata");

const PLATFORM_PACKAGES: Record<string, string> = {
  "win32-x64": "@embedded-postgres/windows-x64",
  "linux-x64": "@embedded-postgres/linux-x64",
  "linux-arm64": "@embedded-postgres/linux-arm64",
  "darwin-arm64": "@embedded-postgres/darwin-arm64",
  "darwin-x64": "@embedded-postgres/darwin-x64",
};

async function loadBinaries() {
  const pkg = PLATFORM_PACKAGES[`${process.platform}-${process.arch}`];
  if (!pkg) {
    throw new Error(`No bundled PostgreSQL build for ${process.platform}-${process.arch}. Use Docker or a hosted database instead.`);
  }
  try {
    return (await import(pkg)) as { pg_ctl: string; initdb: string };
  } catch {
    throw new Error(`Bundled PostgreSQL package "${pkg}" is not installed. Run "npm install" in backend/.`);
  }
}

function run(bin: string, args: string[]) {
  const result = spawnSync(bin, args, { stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`${resolve(bin).split(/[\\/]/).pop()} exited with code ${result.status}`);
  }
}

async function ensureDatabase(adminUrl: string) {
  const admin = new PrismaClient({ datasources: { db: { url: adminUrl } } });
  try {
    await admin.$connect();
    // Look before creating: on a cluster where this role is not a superuser
    // (e.g. the database was added by hand), CREATE DATABASE is refused outright.
    const rows = await admin.$queryRawUnsafe<{ exists: boolean }[]>(`SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1) AS exists`, DATABASE);
    if (rows[0]?.exists) return;
    // CREATE DATABASE cannot run inside a transaction; Prisma runs raw statements bare on PostgreSQL.
    await admin.$executeRawUnsafe(`CREATE DATABASE "${DATABASE}"`);
    console.log(`Created database "${DATABASE}"`);
  } catch (err) {
    // 42P04 = duplicate_database, i.e. created by a concurrent run.
    if ((err as { code?: string }).code !== "42P04") throw err;
  } finally {
    await admin.$disconnect();
  }
}

async function main() {
  const { pg_ctl, initdb } = await loadBinaries();

  if (!existsSync(join(DATA_DIR, "PG_VERSION"))) {
    console.log(`Initialising PostgreSQL cluster in ${DATA_DIR} …`);
    const pwDir = mkdtempSync(join(tmpdir(), "dhrubik-pg-"));
    const pwFile = join(pwDir, "pw");
    writeFileSync(pwFile, PASSWORD);
    try {
      run(initdb, ["-D", DATA_DIR, "-U", USER, "--pwfile", pwFile, "-E", "UTF8", "--no-locale", "-A", "scram-sha-256"]);
    } finally {
      rmSync(pwDir, { recursive: true, force: true });
    }
  }

  const options = `-p ${PORT} -c listen_addresses=localhost`;
  run(pg_ctl, ["-D", DATA_DIR, "-l", join(DATA_DIR, "server.log"), "-o", options, "-w", "start"]);
  console.log(`PostgreSQL listening on localhost:${PORT}`);

  const url = new URL(`postgresql://${USER}:${PASSWORD}@localhost:${PORT}/${DATABASE}`);
  await ensureDatabase(new URL(url.toString().replace(`/${DATABASE}`, "/postgres")).toString());

  console.log(`\n  DATABASE_URL="${url}?schema=public"\n`);
  console.log("In another terminal:  npm run db:migrate && npm run db:seed && npm run dev");

  let stopping = false;
  const keepAlive = setInterval(() => undefined, 60_000);
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    clearInterval(keepAlive);
    console.log("\nStopping PostgreSQL…");
    run(pg_ctl, ["-D", DATA_DIR, "-m", "fast", "-w", "stop"]);
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
