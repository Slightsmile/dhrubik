import { createApp } from "./app";
import { getEnv } from "./config/env";

const env = getEnv();
const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`[api] Dhrubik BCS API ready on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
