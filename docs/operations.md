# Operations runbook

Operational procedures for the Dhrubik platform: environments, database
backups and restores, uptime monitoring, and the scheduled notification job.
Everything here is deliberately runnable by hand (no paid add-ons required) and
can be moved into a managed service later without changing the application.

---

## 1. Environments

| Environment | Frontend | API | Database | Purpose |
| --- | --- | --- | --- | --- |
| **Local** | `localhost:3000` | `localhost:4000` | `docker compose up -d db`, or `npm run db:local` (bundled Postgres) | Day-to-day development and the test suite |
| **Staging** | Vercel preview deployment | A second Render web service | A separate Neon branch (or a second Neon project) | Pre-release checks against production-shaped data |
| **Production** | `dhrubik.vercel.app` | `dhrubik-api.onrender.com` | Neon primary | Live users |

### Staging setup

1. **Database** — create a Neon **branch** off production (Neon: Branches → New branch).
   A branch is copy-on-write, so it starts as an exact clone without doubling storage.
   Use the branch's connection string as `DATABASE_URL`.
2. **API** — duplicate the Render service (`render.yaml` can be applied a second time,
   or use Render → Duplicate). Set:
   - `DATABASE_URL` = the Neon staging branch
   - `JWT_SECRET` = a **different** secret (`openssl rand -hex 32`) — never share sessions
     across environments
   - `FRONTEND_URL` = the staging frontend origin
   - `NODE_ENV=production`
   - Leave `RESEND_API_KEY` / `GEMINI_API_KEY` empty to avoid sending real email or
     spending AI quota from staging
   - Set `CRON_SECRET` only if you want the staging scheduler to run
3. **Frontend** — the Vercel preview deployment needs
   `API_PROXY_TARGET` pointing at the staging API.
4. **Seed** — run `npm run db:seed` in the staging shell only if the branch is empty.
   A branch of production already contains the real question bank.

### Rules

- **Never** point staging at the production database; the seed script upserts demo
  accounts and could overwrite real passwords.
- Treat staging data as disposable. Do not put real user data in it.
- Rotate every secret that was ever pasted into a staging environment before going live.

---

## 2. Database backups

### Managed (recommended for production)

Neon keeps point-in-time restore for paid plans (default window 7 days). Configure:

- **Settings → Storage / Backups** — confirm the retention window meets your needs.
- For longer retention, use the logical backup below on a schedule.

### Logical backup script

`backend/scripts/backup-db.sh` writes a compressed `pg_dump` of the whole database.

```bash
# From the repository root, with DATABASE_URL exported:
DATABASE_URL="postgresql://…" ./backend/scripts/backup-db.sh
```

It writes `backups/dhrubik-<UTC timestamp>.sql.gz` and prints the file path.
Schedule it from cron (or a Render cron job) daily:

```cron
# 02:15 Dhaka time (20:15 UTC the previous day) every day
15 20 * * * DATABASE_URL="postgresql://…" /path/to/Dhrubik/backend/scripts/backup-db.sh >> /var/log/dhrubik-backup.log 2>&1
```

Store the output off-machine (S3, Backblaze B2, Google Drive). A backup that only
lives on the same host is not a backup.

### Restore

```bash
# 1. Stop the API so nothing writes during the restore.
# 2. Restore into the target database (this REPLACES its contents):
gunzip -c backups/dhrubik-2027-01-02T201500Z.sql.gz | psql "$DATABASE_URL"

# 3. Re-apply any migrations newer than the dump.
cd backend && npx prisma migrate deploy

# 4. Start the API and check the health endpoint.
curl -s https://<api-host>/api/health
```

For a Neon branch, restore into a **new** branch first, verify it, then promote —
that keeps the broken state available for inspection.

**Verify a backup at least once a month** by restoring into a scratch branch and
running `npm run test:integration` against it. An untested restore is a guess.

---

## 3. Uptime monitoring

The API exposes two cheap endpoints suitable for external monitors:

| Endpoint | Expected | Notes |
| --- | --- | --- |
| `GET /api/health` | `200` `{"status":"ok",…}` | Confirms the process is up and reports `aiEnabled` |
| `GET /api/stats/public` | `200` `{mocksTaken,questionsAnswered}` | Confirms the database is reachable |

### Setup (any free monitor — UptimeRobot, Better Stack, Cronitor)

1. Create an **HTTP(s) monitor** for `https://dhrubik-api.onrender.com/api/health`
   every 5 minutes, expecting status `200` and the body to contain `"status":"ok"`.
2. Add a second monitor for `/api/stats/public` — this is the one that catches a
   database outage, which `/api/health` alone would not.
3. Alert to email plus at least one chat channel.
4. On a **free Render instance the service sleeps** after inactivity, so the first
   request can take ~30s. Set the monitor timeout to 60s and expect an occasional
   cold-start warning rather than treating it as an outage.

### What to check when a monitor fires

1. Render dashboard → service logs (`[api]` request lines include a request id).
2. `/api/health` directly (bypassing the frontend proxy).
3. Neon dashboard → connection count and any error state.
4. If the database is down, check the backup in `backups/` before touching production.

---

## 4. Scheduled notification job

`POST /api/scheduler/run` enqueues exam-date reminders (7 / 3 / 1 day before the
exam) and drains pending email/push deliveries with backoff retries.

```bash
curl -X POST https://dhrubik-api.onrender.com/api/scheduler/run \
  -H "Authorization: Bearer $CRON_SECRET"
```

Response:

```json
{ "ok": true, "now": "…", "reminders": { "enqueued": 3, "skipped": 120 }, "deliveries": { "sent": 3, "failed": 0 } }
```

- Run it **every 15 minutes** (cron-job.org, Render Cron Job, or GitHub Actions
  `schedule`). The job is idempotent — reminder rows are deduped by
  `user + date + daysLeft`, so repeats are safe.
- Deliveries retry with backoff (1m → 5m → 15m → 30m → 1h) up to
  `NOTIFICATION_MAX_ATTEMPTS` (default 5), then are marked `FAILED` with `lastError`.
- Inspect the queue:

```sql
SELECT status, kind, count(*) FROM notification_outbox GROUP BY status, kind;
SELECT * FROM notification_outbox WHERE status = 'FAILED' ORDER BY updatedAt DESC LIMIT 20;
```

- Without `CRON_SECRET` the endpoint still works for an admin session (useful for
  a manual run from the browser), and returns `403` to everyone else.

---

## 5. Routine checks

| Frequency | Check |
| --- | --- |
| Daily | Uptime monitors green; `FAILED` count in `notification_outbox` not growing |
| Weekly | Render/Neon resource graphs; error lines in `[api]` logs |
| Monthly | Restore a backup into a scratch branch; rotate `CRON_SECRET`; review admin audit log (`Admin → Audit log`) |
| Per release | Migrations applied (`prisma migrate deploy` runs on deploy); health check after rollout |
| On incident | Note the request id from the failing response, correlate with `[api]` logs, then follow the relevant section above |
