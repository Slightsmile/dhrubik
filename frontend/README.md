# Frontend — MARKORA BCS Preliminary platform

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Recharts · Lucide icons.

See the [root README](../README.md) for setup, architecture and the API reference.

```bash
npm install
cp .env.example .env     # optional — the defaults proxy /api/* to http://localhost:4000
npm run dev              # http://localhost:3000
npm run build            # production build
npm run lint
```

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | `/api` | Where the browser sends API requests (same-origin, proxied) |
| `API_PROXY_TARGET` | `http://localhost:4000` | The Express backend that `/api/*` is proxied to |

The API key for Gemini is never present here — all AI calls run in the backend.
