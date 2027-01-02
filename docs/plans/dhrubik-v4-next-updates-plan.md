# Dhrubik — Next Updates Plan (v4)

Written 1 Jan 2027 after the requirement audit (all brief items met, 80/80 backend tests pass, live frontend + API verified). This plan closes the gaps found in the evaluation and hardens the platform after submission.

**Scoring from the audit:** ~90.5 / 100. Biggest deductions: security nits (JWT in body, no CSRF layer, placeholder forgot-password), no CI, no frontend tests, and the `@dhrubik.test` demo-account bypass. P0 items below map 1:1 to those deductions; P1/P2 are quality and growth.

---

## P0 — Close evaluation gaps (do first)

### 1. Real password reset flow
Today `/forgot-password` is a help page; a reviewer will probe it.
- **Backend:** `PasswordResetToken` model (`id`, `userId`, `tokenHash` sha256, `expiresAt` 30 min, `usedAt`); `POST /auth/forgot-password` (always returns 200 — no account enumeration), `POST /auth/reset-password`; rate-limit both; single-use + invalidate all other tokens on use.
- **Delivery:** email provider optional — when `RESEND_API_KEY`/SMTP is unset, log the reset link server-side and show a "contact support" fallback, never leak the token in the API response in production.
- **Frontend:** replace the help copy with a real form + `/reset-password?token=…` page; new pages in EN + BN.
- **Acceptance:** integration test: request → consume token → old password rejected, new accepted, token re-use rejected, expired token rejected.

### 2. Session & cookie hardening
- Stop returning `token` in `POST /auth/login` and `/auth/register` JSON for browser callers. Keep Bearer support for tests/scripts via an explicit opt-in (e.g. `?client=api` or `X-Client: api` header), so the HttpOnly cookie is the only browser credential path.
- Add `tokenVersion Int @default(0)` on `User`; include it in the JWT payload and check it in `requireAuth`. Bump it on password change, password reset and account deletion — this makes "log out everywhere" and resets real.
- CSRF: add an `Origin`/`Referer` allow-list middleware on non-GET `/api` routes (cheap, covers the SameSite=Lax residual risk). Optionally add a double-submit token later.
- **Files:** `backend/src/lib/auth.ts`, `backend/src/middleware/auth.ts`, `backend/src/routes/auth.ts`, `backend/src/routes/profile.ts`, new migration.
- **Acceptance:** integration tests for token-version invalidation, foreign-Origin rejection, and that cookies work end-to-end through the Vercel proxy.

### 3. GitHub Actions CI
- `.github/workflows/ci.yml`:
  - `backend`: Postgres 16 service, `npm ci`, `prisma generate`, `prisma migrate deploy`, `npm run typecheck`, `npm test` (80 tests), `npm run build`.
  - `frontend`: `npm ci`, `npx tsc --noEmit`, `npx eslint src`, `npm run build`.
- Add status badge to README.
- **Acceptance:** green on `main`; a deliberately broken test fails the job.

### 4. Replace the demo-account email bypass
`startExam` checks `me.email.endsWith("@dhrubik.test")`; that is a hard-coded loophole a reviewer can spot.
- Add `isDemo Boolean @default(false)` to `User`; seed sets it for the three demo accounts; `startExam` checks the flag instead of the email suffix.
- Keep the exemption (documented) but make it data: an admin can unset it from the Users panel, and the README states exactly what it bypasses.
- **Acceptance:** existing integration tests still pass; add a test that a non-demo Free user gets `403 PRO_ONLY_MODE` for Full Mock and `DAILY_LIMIT_REACHED` after one Quick Run.

### 5. Frontend test baseline
- Vitest + React Testing Library for pure client logic: extract the countdown math (`baseRemainingMs - (now - receivedAt)`) into a tested util, the answer save queue, and submit-on-expiry trigger.
- Playwright e2e (one spec): register → Quick Run → answer/change/mark → reload (timer preserved) → submit → results; admin login → edit exam config.
- **Acceptance:** `npm test` and `npm run e2e` in CI; at least the exam lifecycle is covered.

---

## P1 — Robustness, polish, accessibility

### 6. Backend refactors
- Admin bulk import (`POST /admin/questions/bulk`) does sequential upserts per row — batch subjects/topics first, then create/update questions in chunks inside one transaction; add a 1000-row test.
- Consistent list pagination on attempts, vault items and admin results; shared `pageOf` helper already exists — reuse it.
- Structured request logging (request id, status, duration) and a single JSON error shape audit; keep Zod errors as 400 with field details.
- Add coverage reporting (`vitest --coverage`) and a minimum threshold for `src/lib` + `src/services/ai.ts`.

### 7. Accessibility pass
- Modal: focus trap, `Escape` close, return focus to trigger.
- Timer: `aria-live="polite"` announcements at 10/5/1 minutes; save-state announcements.
- Contrast check on `amber`/`cherry` badges on `paper`; verify keyboard-only full exam run.
- Translate remaining English-only UI: admin panels, profile labels when `lang=bn`.

### 8. Performance & PWA polish
- Lazy-load Recharts and `ExplainButton`; measure with `@next/bundle-analyzer`; target Lighthouse mobile ≥ 90 on `/` and `/dashboard`.
- Precache exam shell in the service worker; verify update flow (skipWaiting + reload prompt).
- Add `docs/` or move the planning `.md` files into `docs/plans/` so the repo root is clean before review; decide on `.zcode/` (gitignore it).

---

## P2 — Product growth (post-submission)

### 9. Mistake Vault spaced repetition
Schedule retries by `wrongCount` and last outcome (e.g. 1d → 3d → 7d → mastered), "due today" queue, and surface it on the dashboard.

### 10. Real payments behind the existing checkout
SSLCommerz sandbox (or bKash) session create + IPN/webhook verification, idempotent subscription upsert keyed by `paymentRef`; keep the current simulated path only in development. `Subscription` model already carries `paymentRef`/`paymentMethod`, so the API shape does not change.

### 11. AI hardening
Per-user daily AI quota, server-side response cache for repeated explanations, model fallback chain (e.g. flash → flash-lite), prompt-injection delimiters around user-supplied question text, admin toggle to disable AI without redeploy.

### 12. Notifications & email
Exam-date reminders (the profile already stores `examDate`), password reset and payment receipts via the same provider chosen in P0 #1; retry queue for push failures.

### 13. Analytics & progress
Score trend over attempts, per-subject trend, predicted-score band, export results as PDF; admin audit log for question/config edits.

### 14. Engagement
Daily question widget (landing plan P2) and a study-streak counter built from existing `ExamAttempt.startedAt`; countdown band to `examDate`.

### 15. Operations
Staging database + environment, automated Postgres backups, uptime check on `/api/health`, Sentry (or equivalent) for frontend + backend, Render release command to run `prisma migrate deploy` automatically.

---

## Suggested sequence

| Order | Item | Why now |
| --- | --- | --- |
| 1 | P0 #4 demo-account flag | Small change, removes the most visible "loophole" in review |
| 2 | P0 #2 session hardening | Security marks; unlocks real logout-everywhere |
| 3 | P0 #1 password reset | Closes the only broken-looking user flow |
| 4 | P0 #3 CI + #5 frontend tests | Makes every later change verifiable |
| 5 | P1 #6–#8 | Quality, a11y, perf — steady score gains |
| 6 | P2 #9–#10 | Spaced repetition + real payment are the strongest product next steps |

Each P0/P1 item ships with: migration (if any), integration/unit test, README update where behaviour or env vars change, and a single focused commit so the history stays readable.
