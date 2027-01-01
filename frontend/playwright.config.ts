import { defineConfig } from "@playwright/test";

// Locally on Windows we reuse the installed Edge; CI (Linux) installs Chromium.
const channel = process.env.PW_CHANNEL || (process.platform === "win32" ? "msedge" : undefined);

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    channel,
    trace: "retain-on-failure",
  },
  webServer: [
    {
      // Express API on :4000 (uses backend/.env locally; CI supplies env vars).
      command: "npm run dev",
      cwd: "../backend",
      url: "http://localhost:4000/api/health",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // Next.js on :3000, proxying /api/* to the backend.
      command: "npm run dev",
      cwd: ".",
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { API_PROXY_TARGET: "http://localhost:4000" },
    },
  ],
});
