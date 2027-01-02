# Dhrubik — AI-Powered BCS Preliminary Online Examination Platform

[![CI](https://github.com/Slightsmile/dhrubik/actions/workflows/ci.yml/badge.svg)](https://github.com/Slightsmile/dhrubik/actions/workflows/ci.yml)

A production-ready, mobile-first platform for practising the **BCS Preliminary** exam: a 100-question Full Mock and a 50-question Quick Run under real exam conditions (server-side timer, negative marking), a personal **Mistake Vault**, and a backend-only **AI coach** that explains questions and builds a 7-day study plan.

Built for the MARKORA SOLUTIONS technical assessment. Bangla and English content throughout (UTF-8).

---

## Contents

- [Features](#features)
- [Tech stack and rationale](#tech-stack-and-rationale)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [The question bank: 50 official + 50 sample MCQs](#the-question-bank-50-official--50-sample-mcqs)
- [Database schema](#database-schema)
- [API reference](#api-reference)
- [How it works](#how-it-works)
- [Test credentials](#test-credentials)
- [Testing](#testing)
- [Installable app & notifications](#installable-app--notifications)
- [Security](#security)
- [Deployment](#deployment)
- [Project layout](#project-layout)

---

## Features

| Area | What you get |
| --- | --- |
| **Exams** | Full Mock (100 Q / 60 min, **Pro only**) and Quick Commute Run (50 Q / 30 min, Free daily allowance); randomised question draw; server-authoritative `endsAt`; auto-save of every answer; mark-for-review; Question Status Palette; confirmation before submit; automatic submit at `00:00`; which modes the Free plan can start is an admin toggle (`freeAccess`) |
| **Marking** | `+1` correct, `−0.5` wrong, `0` unanswered; pass at 40% — all editable by the Admin |
| **Results** | Score card, pass/fail badge and outcome donut for everyone; subject-wise accuracy, weakest topics and the full answer review with Bangla/English explanations for Pro |
| **Mistake Vault** (Pro) | Every wrong or skipped question is kept; spaced-repetition retries repeat 1 → 3 → 7 days apart; a question graduates to *mastered* after three correct reviews in a row |
| **AI coach** (Pro) | "Explain simply" per question and a weakness report + 7-day plan — with a deterministic offline fallback so it always works |
| **Subscriptions** | Free plan: one Quick Run per day + basic results; Pro (৳199 / 30 days) unlocks the Full Mock, unlimited runs, full results and the Pro tools — activated via bKash/Nagad or card (launch offer: no payment taken while the gateway is connected) |
| **Admin** | CRUD for questions, subjects and topics; read-only users, subscriptions and results; exam settings |
| **Landing page** | Public page at `/` — hero with a preview of the exam screen, exam rules, modes, features, how it works, Free vs Pro plans |
| **Branding** | Dhrubik logo as vector art (SVG) in every header; the mark alone is the favicon and app icon, in light and dark variants |
| **Installable app** | Web app manifest + service worker; an **Install app** button on the dashboard adds Dhrubik to a phone's home screen and opens full-screen |
| **Push notifications** | Allow notifications on the dashboard; the server sends web push (VAPID) to each registered device, and a test notification confirms it works |

### Pages

| Route | Who | What |
| --- | --- | --- |
| `/` | public | Landing page. Signed-in visitors are sent to `/dashboard` |
| `/login`, `/register` | public | Email and password with show/hide, forgot-password and reset flow, batch select and consent links. Both land on `/dashboard` after success. Demo accounts live in this README only |
| `/dashboard` | signed in | Exam mode cards, continue an open exam, recent attempts |
| `/exam/[attemptId]` | owner | The exam engine: timer, palette, auto-save, submit |
| `/results`, `/results/[attemptId]` | signed in | Attempt history; Free gets the basic scorecard, Pro gets charts and full answer review |
| `/mistake-vault`, `/ai` | Pro | Vault retries; explanations and the weakness report |
| `/upgrade`, `/profile` | signed in | Pro activation (launch offer, ৳199 / 30 days); name, target batch, exam date, language, notifications, password change and account deletion |
| `/admin` | admin | Admin dashboard |

Signing in always goes to the dashboard. A page that needs a login sends you to `/login`, and from there to `/dashboard` — not back to the page you came from.

---

## Tech stack and rationale

| Choice | Why |
| --- | --- |
| **Next.js 16 (App Router) + TypeScript + Tailwind CSS 4** | Server-rendered static shells with streamed dynamic content (`cacheComponents`), first-class TypeScript, utility styling with a small design-token theme |
| **Recharts** | Subject/topic accuracy charts that stay readable on a phone |
| **Express 5 + TypeScript** | Small, explicit HTTP layer; async errors reach one error handler |
| **Prisma 6 + PostgreSQL** | Typed queries, migrations, and transactional marking (`$transaction`) |
| **Zod** | One validation schema per endpoint; the same schema documents and enforces the contract |
| **`bcrypt` + JWT** | Password hashing (cost 10); JWT in an `HttpOnly` `SameSite=Lax` cookie, with `Authorization: Bearer` for tests and scripts |
| **`@google/genai`** | Gemini calls live only in the backend; the key never reaches the browser |
| **Vitest + Supertest** | Fast unit tests plus real HTTP integration tests against PostgreSQL |

---

## Architecture

```
┌─────────────────────────────┐          ┌──────────────────────────────────────┐
│  Frontend (Vercel)          │          │  Backend (Render / Railway / VPS)    │
│  Next.js 16 · Tailwind 4    │          │  Express 5 · Prisma 6 · Zod          │
│                             │  /api/*  │                                      │
│  Browser ──► Next rewrites ─┼──────────┼─► helmet → CORS → JSON → cookies      │
│  (same-origin cookies)      │  proxy   │      → rate limit → routes            │
│                             │          │           │            │             │
│  Client pages fetch /api/*  │          │      services       middleware        │
│  with credentials: include  │          │   exam · results      requireAuth     │
│                             │          │   vault · ai          requireAdmin    │
└─────────────────────────────┘          │   history             requirePro      │
                                         │      │        │                      │
                                         │   PostgreSQL   Gemini (optional)     │
                                         │   (Neon /      ── fallback if no key │
                                         │    Supabase)                        │
                                         └──────────────────────────────────────┘
```

- **First-party cookie, any deployment.** The browser only ever talks to the Next.js origin; `next.config.ts` proxies `/api/*` to the Express server. The auth cookie therefore stays first-party (`SameSite=Lax` works) even when the API lives on another domain.
- **Server-authoritative exams.** The timer is computed from the server's `endsAt` and `serverTime`, not a client countdown; answers are rejected after `endsAt + 3s`; scoring happens only on the server inside a transaction.
- **No answer-key leaks.** Active-exam endpoints map fields explicitly and never include `correctAnswer` or `explanation`. Integration tests assert this.
- **Layering.** `routes` (HTTP + validation) → `services` (business rules) → `lib` (pure functions: scoring, timer math, CSV). Pure logic is unit-tested without a database.

---

## Getting started

**Prerequisites:** Node.js 20.12+ and npm. PostgreSQL 15+ — bring your own, use Docker, or use the bundled option below.

### 1. Backend

```bash
cd backend
npm install                      # also generates the Prisma client
cp .env.example .env             # then set DATABASE_URL and JWT_SECRET
```

Generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

<details>
<summary><strong>Option A — bundled PostgreSQL, no Docker</strong> (recommended for a quick start)</summary>

```bash
npm run db:local                 # real PostgreSQL 17 binaries, data in backend/.pgdata
```

This starts a cluster on `localhost:5432` and creates the `dhrubik_bcs` database — the same URL as `.env.example`. Leave it running and run the next steps in another terminal. Available for macOS (arm64/x64), Linux (x64/arm64) and Windows x64; press `Ctrl+C` to stop, data persists.

</details>

<details>
<summary><strong>Option B — Docker</strong></summary>

```bash
docker compose up -d             # from the repo root
```

Same URL and credentials as `.env.example`.

</details>

<details>
<summary><strong>Option C — hosted</strong> (Neon / Supabase)</summary>

Create an empty database and put its connection string in `DATABASE_URL`, e.g.
`postgresql://user:password@ep-xxxx.neon.tech/neondb?sslmode=require&schema=public`.

</details>

### 2. Migrate and seed

```bash
npm run db:migrate               # prisma migrate deploy
npm run db:seed                  # imports the dataset + samples + config + test accounts
npm run dev                      # http://localhost:4000
```

The seed is **idempotent** — every write is an upsert keyed by a unique field, so it is safe to re-run.

### 3. Frontend

```bash
cd ../frontend
npm install
cp .env.example .env             # defaults proxy /api/* to http://localhost:4000
npm run dev                      # http://localhost:3000
```

Open [http://localhost:3000](http://localhost:3000) for the landing page, then **Log in** with one of the [test credentials](#test-credentials) below — you land on the dashboard.

### Production builds

```bash
cd backend  && npm run build && npm start     # compiles to backend/dist
cd frontend && npm run build && npm start     # Next.js production build
```

---

## The question bank: 50 official + 50 sample MCQs

The official paper is `MARKORA_BCS_50_MCQ_Dataset.csv` — UTF-8 with a BOM, comma-separated, with quoted fields such as `"Geography, Environment & Disaster"`. The loader in `backend/src/lib/csv.ts`:

- strips the UTF-8 BOM so the first header is `id`, not `\uFEFFid`;
- auto-detects the delimiter (`,` or tab) from the header line;
- handles RFC 4180 quoted fields, doubled quotes and `CRLF`/`LF` line endings;
- validates every row (`A`–`D` answer key, required columns) before anything is written.

| Rows | `externalId` | `isPlaceholder` | Purpose |
| --- | --- | --- | --- |
| **50 official MCQs** | `1` … `50` (from the dataset) | `false` | Imported idempotently by `externalId` |
| **50 sample MCQs** | `PH-001` … `PH-050` | `true` | Added so the **100-question Full Mock works out of the box** |

The sample questions are clearly marked: they carry `isPlaceholder = true`, their explanations end with *"(Placeholder sample question.)"* / *" (নমুনা প্রশ্ন — placeholder।)"*, and the UI shows a **“Sample question”** badge in exams, results and the admin list. They are ordinary BCS-style questions (Bangla and English, all ten subjects) and are safe to keep — but an Admin can replace them at any time from **Admin → Questions**, or deactivate them there.

> **Re-running the seed** is an *upsert by `externalId`*: it restores the 100 seeded questions (official and sample) to their original content and re-creates any that are missing. Questions you added yourself in Admin have no seeded `externalId` and are left untouched. Don't re-seed if you have edited the seeded questions in place and want to keep those edits.

---

## Database schema

```mermaid
erDiagram
    User ||--o| Subscription : "has"
    User ||--o{ ExamAttempt : "takes"
    User ||--o{ MistakeVault : "owns"
    Subject ||--o{ Topic : "contains"
    Subject ||--o{ Question : "groups"
    Topic ||--o{ Question : "groups"
    ExamAttempt ||--o{ AttemptAnswer : "has"
    Question ||--o{ AttemptAnswer : "answered in"
    Question ||--o{ MistakeVault : "queued in"

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        enum role "USER | ADMIN"
        string targetBcsBatch "e.g. 47th BCS"
        datetime createdAt
        datetime updatedAt
    }
    Subscription {
        string id PK
        string userId FK,UK
        enum plan "FREE | PRO"
        enum status "ACTIVE | EXPIRED"
        datetime startDate
        datetime expiryDate
        string paymentRef UK
        enum paymentMethod "SIMULATED_BKASH | SIMULATED_SSLCOMMERZ"
    }
    Subject {
        string id PK
        string name UK
    }
    Topic {
        string id PK
        string subjectId FK
        string name "unique per subject"
    }
    Question {
        string id PK
        string externalId UK "nullable"
        string subjectId FK
        string topicId FK
        string question
        string optionA
        string optionB
        string optionC
        string optionD
        enum correctAnswer "A | B | C | D"
        string explanation
        bool isPlaceholder "default false"
        bool isActive "default true"
    }
    ExamConfig {
        enum mode UK "FULL_MOCK | QUICK_RUN"
        int questionCount "100 | 50"
        int durationMinutes "60 | 30"
        float marksCorrect "1"
        float marksWrong "-0.5"
        float passPercentage "40"
        int freeDailyLimit "1"
        bool freeAccess "false for FULL_MOCK, true for QUICK_RUN"
    }
    ExamAttempt {
        string id PK
        string userId FK
        enum mode "FULL_MOCK | QUICK_RUN | MISTAKE_VAULT"
        enum status "IN_PROGRESS | SUBMITTED"
        datetime startedAt
        datetime endsAt "server-computed, UTC"
        datetime submittedAt
        int totalQuestions
        int correctCount
        int incorrectCount
        int unansweredCount
        float score
        float percentage
        bool passed
    }
    AttemptAnswer {
        string attemptId FK
        string questionId FK "unique per attempt"
        enum selectedOption "A-D, nullable"
        bool isMarkedForReview
        bool isCorrect "nullable, set on submit"
        int position "question order"
    }
    MistakeVault {
        string userId FK
        string questionId FK "unique per user"
        int wrongCount
        enum status "ACTIVE | MASTERED"
        datetime lastAttemptedAt
    }
    User ||--o{ PushSubscription : "receives push on"
    PushSubscription {
        string userId FK
        string endpoint UK "push service URL"
        string p256dh "device key"
        string auth "device key"
        datetime createdAt
    }
```

---

## API reference

Base URL: `http://localhost:4000/api` (or `/api` through the frontend). Every response is JSON. Errors always have the shape `{ "error": string, "code"?: string, "details"?: unknown }`.

**Auth:** 🔓 public · 🔒 `requireAuth` (cookie or `Authorization: Bearer <jwt>`) · 👑 `requireAdmin` · ⭐ `requirePro` (Pro users and admins)

### Health

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | 🔓 | `{ status: "ok", time, aiEnabled }` — `aiEnabled` is true when a Gemini key is configured and the admin kill switch is on |

### Authentication & profile

| Method | Path | Auth | Body | Notes |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | 🔓 | `{ name, email, password, targetBcsBatch? }` | `201 { user, token? }` + sets the HttpOnly cookie. `409` if the email exists. Password ≥ 8 chars. The `token` field is only returned to explicit API clients (`X-Client: api` header or `?client=api`) — browsers use the cookie only |
| POST | `/auth/login` | 🔓 | `{ email, password }` | `200 { user, token? }` + sets the cookie. `401 INVALID_CREDENTIALS` (same error for unknown email and wrong password). `token` is only returned to API clients (`X-Client: api`) |
| POST | `/auth/logout` | 🔓 | — | Clears the cookie |
| POST | `/auth/forgot-password` | 🔓 | `{ email }` | Always `200 { ok, message }` (no account enumeration). Emails a 30-minute single-use reset link via Resend when `RESEND_API_KEY` is set; outside production without a provider it also returns `devResetUrl` and logs the link |
| POST | `/auth/reset-password` | 🔓 | `{ token, newPassword }` | `200 { ok, message }`. Marks the token used, invalidates every other session (tokenVersion bump) and all other reset links. `400 RESET_TOKEN_INVALID` for unknown, used or expired tokens |
| GET | `/auth/me` | 🔒 | — | `{ user, plan: { plan, isActivePro, subscription } }` |
| PUT | `/profile` | 🔒 | `{ name?, targetBcsBatch? }` | At least one field |

### Subscription

| Method | Path | Auth | Body | Notes |
| --- | --- | --- | --- | --- |
| GET | `/subscription/status` | 🔒 | — | Plan, per-mode `freeDailyLimit`, `freeAccess`, `usedToday`, `resetsAt` |
| POST | `/subscription/checkout` | 🔒 | `{ paymentMethod: "SIMULATED_BKASH" \| "SIMULATED_SSLCOMMERZ" }` | `201 { message, subscription }`. Activates Pro for 30 days (extends an active subscription), records a unique `paymentRef`. Enqueues a **payment-receipt email** (deduped by `paymentRef`) and a **push confirmation** through the durable outbox — delivery failures never affect the checkout result |

### Notifications (web push)

| Method | Path | Auth | Body / Query | Notes |
| --- | --- | --- | --- | --- |
| GET | `/notifications/status` | 🔒 | — | `{ enabled, vapidPublicKey, devices }`. `enabled` is `false` until the server has VAPID keys |
| POST | `/notifications/subscribe` | 🔒 | `{ endpoint, keys: { p256dh, auth } }` | Registers one device (the browser's push subscription). `201 { subscribed: true }`. `503 NOTIFICATIONS_DISABLED` without VAPID keys |
| DELETE | `/notifications/subscription` | 🔒 | `?endpoint=` | Forgets one device. `{ subscribed: false, removed }` |
| POST | `/notifications/test` | 🔒 | — | Sends a test notification to the caller's devices. `400 NO_SUBSCRIPTION` if none is registered, `502 PUSH_FAILED` if the push service refused |

### Engagement — question of the day

| Method | Path | Auth | Body | Notes |
| --- | --- | --- | --- | --- |
| GET | `/daily` | 🔒 | — | `{ day, streak, question, answered }`. One deterministic question per **Dhaka calendar day** (same for everyone, stable across restarts); the answer key and explanation are withheld until answered. `answered` is `null` or `{ selectedOption, isCorrect, correctAnswer, explanation }` |
| POST | `/daily/answer` | 🔒 | `{ selectedOption }` | `201 { isCorrect, correctAnswer, explanation, streak }`. One answer per Dhaka day — a second attempt returns `409 DAILY_ALREADY_ANSWERED` |

The **study streak** counts consecutive Dhaka days with either a submitted exam or a daily-question answer. Today having no activity yet does not break the streak (it is measured from yesterday until the day is over). The dashboard shows the streak and the daily-question card; answering it also updates the streak immediately.

### Notifications & email (outbox + scheduler)

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/scheduler/run` | cron secret **or** admin session | Runs all periodic notification work: enqueues exam-date reminder emails (7 / 3 / 1 day before), then drains the delivery queue. `403` without a valid `Authorization: Bearer $CRON_SECRET` (or `x-cron-secret`) header or an admin session |

Every outbound message (email or push) is written to `notification_outbox` (`PENDING`) before delivery. The scheduler retries failures with backoff (1m → 5m → 15m → 30m → 1h) up to `NOTIFICATION_MAX_ATTEMPTS` (default 5), then marks them `FAILED` with a `lastError`; devices the push service reports gone are pruned. A unique `dedupeKey` (e.g. `receipt:<userId>:<paymentRef>`, `exam-reminder:<userId>:<date>:<daysLeft>`) makes re-running jobs idempotent.

Transactional emails go through **Resend**: password reset (works even without a key, falling back to a server-side log + `devResetUrl` outside production), Pro payment receipts, and exam-date reminders. Set `RESEND_API_KEY` and `EMAIL_FROM` to enable real delivery; the scheduler is typically invoked from a cloud cron (e.g. every 15 minutes) pointed at `POST https://<api>/api/scheduler/run` with `Authorization: Bearer $CRON_SECRET`.

### Question bank (public, read-only)

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/questions/subjects` | 🔓 | All subjects with their topics and question counts |
| GET | `/questions/subjects/:id/topics` | 🔓 | Topics of one subject |

### Exams

| Method | Path | Auth | Body / Query | Notes |
| --- | --- | --- | --- | --- |
| GET | `/exams/configs` | 🔒 | — | Exam mode cards for the dashboard: counts, marking, `freeAccess`, `usedToday`, `inProgressId` |
| GET | `/exams` | 🔒 | `?page=&pageSize=` | `{ attempts, total, page, pageSize, pages }` — newest first, page defaults 1 / size 20 (max 100). Expired in-progress attempts are auto-submitted first |
| POST | `/exams/start` | 🔒 | `{ mode: "FULL_MOCK" \| "QUICK_RUN" }` | `201 { attempt, redirect }`. `403 PRO_ONLY_MODE` if the mode has `freeAccess: false` and the caller is on the Free plan; `403 DAILY_LIMIT_REACHED` on the Free daily cap; `409 ATTEMPT_IN_PROGRESS` if one is already open |
| GET | `/exams/:attemptId` | 🔒 | — | `{ attempt (with serverTime), config, questions[] }`. **No `correctAnswer` / `explanation`.** An expired attempt is auto-submitted and returned as `SUBMITTED` with `questions: []` |
| PATCH | `/exams/:attemptId/answer` | 🔒 | `{ questionId, selectedOption?, isMarkedForReview? }` | Saves in real time. `409 EXAM_SUBMITTED` / `403 EXAM_EXPIRED` once closed |
| POST | `/exams/:attemptId/submit` | 🔒 | — | `200 { attempt, redirect }`. Idempotent; safe under concurrent calls |
| GET | `/exams/:attemptId/result` | 🔒 | — | `{ attempt, marking, reviewLocked, breakdown: { subjects, topics }, answers[] }`. Free callers get `reviewLocked: true` with empty `breakdown` and `answers` (basic scorecard only); Pro/admin get the full review with the answer key and explanations. `409 EXAM_IN_PROGRESS` while open. Auto-submits an expired attempt |

### Mistake Vault ⭐

| Method | Path | Auth | Body / Query | Notes |
| --- | --- | --- | --- | --- |
| GET | `/mistake-vault` | 🔒 ⭐ | `?status=ACTIVE\|MASTERED&due=1&page=&pageSize=` | `{ items[], counts: { active, mastered, total, due, nextDueAt } }`; each item carries `stage`, `dueAt` and `due`. `due=1` returns only the "due today" queue (most overdue first). Adding `page` or `pageSize` (max 100) also returns `total`, `page`, `pageSize`, `pages` |
| POST | `/mistake-vault/retry` | 🔒 ⭐ | `{ count?: 1–50, default 20 }` | Draws from due items only. `201 { attempt, redirect }`. `400 VAULT_EMPTY` if nothing is active; `409 VAULT_NOT_DUE` (with `details.nextDueAt`) if nothing is due yet; `409 ATTEMPT_IN_PROGRESS` |

### AI ⭐

| Method | Path | Auth | Body | Notes |
| --- | --- | --- | --- | --- |
| POST | `/ai/explain` | 🔒 ⭐ | `{ questionId, selectedOption?, language? }` | `{ data: { simple, example, mnemonic }, source, model?, cached?, note }`. Fresh cached explanations are reused without consuming quota. `409 EXAM_IN_PROGRESS` if the question is in one of your open exams; `429 AI_DAILY_LIMIT_REACHED` (with `details.limit` and `details.resetsAt`) when the daily live-AI quota is exhausted |
| GET | `/ai/weakness-analysis` | 🔒 ⭐ | — | `{ data: { summary, overallAccuracy, weaknesses[], strengths[], studyPlan[7] }, source, model?, note }`; same `429 AI_DAILY_LIMIT_REACHED` quota behaviour |

`source` is `"gemini"` or `"fallback"` — see [AI integration & fallback mode](#ai-integration--fallback-mode).

### Admin 👑

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/admin/stats` | Overview counts |
| GET | `/admin/questions` | `?search=&subjectId=&topicId=&isPlaceholder=&isActive=&page=&pageSize=` → `{ items, total, page, pageSize, pages }` |
| POST | `/admin/questions` | `{ subjectId, topicId, question, optionA–D, correctAnswer, explanation, isPlaceholder?, isActive?, externalId? }` → `201`. `400` if the topic belongs to another subject |
| POST | `/admin/questions/bulk` | `{ format: "csv"\|"json", data }` (max 1000 rows) → `201 { created, updated, skipped, errors[{ row, message }] }`. Batched: subjects/topics via `createMany`, one externalId lookup, transaction chunks with per-row fallback; idempotent for repeated externalIds |
| PUT | `/admin/questions/:id` | Any subset of the create fields |
| DELETE | `/admin/questions/:id` | `409 QUESTION_IN_USE` if exam answers reference it — deactivate instead |
| GET / POST / PUT / DELETE | `/admin/subjects`, `/admin/subjects/:id` | `{ name }`. Delete → `409 SUBJECT_IN_USE` while it has questions or topics |
| POST / PUT / DELETE | `/admin/topics`, `/admin/topics/:id` | `{ subjectId, name }`. Delete → `409 TOPIC_IN_USE` while it has questions |
| GET | `/admin/users` | `?search=&page=&pageSize=` — read-only, never includes `passwordHash` |
| GET | `/admin/subscriptions` | `?search=&page=&pageSize=` — read-only |
| GET | `/admin/results` | `?search=&page=&pageSize=` — read-only, submitted attempts |
| GET | `/admin/exam-configs` | Both config rows |
| PUT | `/admin/exam-configs/:mode` | `{ questionCount, durationMinutes, marksCorrect, marksWrong, passPercentage, freeDailyLimit, freeAccess }` — `marksWrong` cannot be positive; `freeAccess: false` makes that mode Pro-only |
| GET | `/admin/ai-settings` | `{ enabled }` — live AI kill-switch state |
| PUT | `/admin/ai-settings` | `{ enabled }` — turn live AI generation on/off immediately, without a redeploy; while off, AI endpoints serve the deterministic fallback and bypass cached explanations |
| GET | `/stats/audit` | Admin-only immutable change log (`?page=&pageSize=&target=`): who changed questions/subjects/topics/exam config/AI settings, what, and when |
| GET | `/stats/progress` | 🔒 ⭐ Pro-only progress analytics: `{ trend[], subjects[], overallAccuracy, prediction }` — the last submitted scores, per-subject accuracy, and an honest predicted band (hidden until ≥3 attempts / ≥30 answered questions) |

---

## How it works

### Exam lifecycle

1. **Start** — the server checks the plan, draws `questionCount` random *active* questions (Fisher–Yates with a CSPRNG), creates one `ExamAttempt` and its `AttemptAnswer` rows, and fixes `endsAt = now + durationMinutes` in UTC.
2. **Answer** — every tap is `PATCH`ed immediately. The client queues saves so rapid taps cannot race each other, and retries transient failures.
3. **Timer** — the client computes the remaining time from the server's `endsAt` and the offset to `serverTime`, so refreshing the page or changing the device clock cannot extend the exam.
4. **Submit** — manual (after a confirmation dialog) or automatic at `00:00`. If a user simply closes the tab, the attempt is auto-submitted the next time it is fetched.
5. **Marking** — inside one transaction the attempt is atomically claimed (`IN_PROGRESS → SUBMITTED`), each answer gets `isCorrect`, and the attempt's `score`, `percentage`, `passed` and counts are stored. A second or concurrent submit sees the attempt is already submitted and returns the stored result.

```
score       = correct × marksCorrect + incorrect × marksWrong      (default +1 / −0.5)
percentage  = score ÷ (totalQuestions × marksCorrect) × 100
passed      = percentage ≥ passPercentage                            (default 40%)
```

### Subscription restrictions

| | Free | Pro |
| --- | --- | --- |
| Full Mock | — (Pro-only mode) | Unlimited |
| Quick Run | `freeDailyLimit` per day (default 1) | Unlimited |
| Results | Basic scorecard: score, percentage, pass/fail, correct/incorrect/unanswered counts | Full subject/topic breakdown and per-question answer review with explanations |
| Mistake Vault | — | ✓ |
| AI coach | — | ✓ |

- **Mode access is data-driven.** `ExamConfig.freeAccess` decides whether the Free plan may start a mode. The seed (and the migration) set `FULL_MOCK.freeAccess = false` and `QUICK_RUN.freeAccess = true`, and an Admin can flip it per mode from **Admin → Exam settings** without a redeploy. `POST /exams/start` returns `403 PRO_ONLY_MODE` when Free tries a locked mode; Pro and Admin ignore the flag.
- **Basic results for Free.** `GET /exams/:attemptId/result` marks the payload `reviewLocked: true` and returns empty `breakdown` and `answers` for Free callers; the scorecard fields live on the attempt itself, so Free still sees score, percentage, pass/fail and counts. Pro and Admin get `reviewLocked: false` with the full review.
- “Per day” follows the **Bangladesh calendar day (BST, UTC+6)**.
- Pro lasts 30 days from checkout (or from the current expiry if renewed early). A subscription past its expiry is lazily flipped to `EXPIRED` the next time the plan is read.
- Checkout is a **launch offer** — Pro activates instantly for 30 days, no real money moves and no payment details are collected until the gateway is connected.
- Admins pass `requirePro` too, so they can preview every feature.
- Seeded `@dhrubik.test` demo accounts are exempt from the Free daily cap (and from the Pro-only mode lock) so the three submission logins stay usable in a live review.

### Mistake Vault retry logic (spaced repetition)

- On every **Full Mock / Quick Run** submit, each wrong or skipped question is upserted into the vault as `ACTIVE`, `stage = 0`, due the next Dhaka day (`dueAt = startOfDayInDhaka(now) + 1 day`); wrong answers also increment `wrongCount`.
- A retry draws up to `count` (default 20) **due** questions — `ACTIVE` and `dueAt <= now` — most overdue first, and opens a normal exam screen in `MISTAKE_VAULT` mode — 45 seconds per question, minimum 5 minutes, **no negative marking** (+1 / 0).
- The review schedule is **1 → 3 → 7 days → mastered**: a correct review advances `stage` (0→1→2) and sets `dueAt` that many Dhaka days out; the correct review at `stage = 2` graduates the item to `MASTERED`. A wrong review resets `stage` to 0 (due tomorrow) and increments `wrongCount`; a skipped review leaves the schedule unchanged (still due).
- A `MASTERED` question answered wrongly in a later exam revives as `ACTIVE` at `stage = 0`, due tomorrow.
- Only one vault retry may be open at a time.
- `GET /mistake-vault` returns `counts.due` (the "due today" queue) and `counts.nextDueAt` (earliest review among active items), and `?due=1` lists the queue itself; the dashboard's Mistake Vault card surfaces the due count with a one-click review start.

### AI integration & fallback mode

Both AI features are **backend-only** (Pro) and share one hardened pattern in `backend/src/services/ai.ts`:

1. **Explanation cache first.** A generated explanation is cached server-side (`ai_explanation_cache`) for `AI_EXPLANATION_CACHE_TTL_DAYS` (default 30). The cache key hashes the question content, options, correct answer, reference explanation, selected option and language, so editing a question naturally invalidates old entries. A fresh cache hit returns `cached: true` and does **not** consume quota.
2. **Admin kill switch.** An admin can turn live AI off immediately from **Admin → Exam settings** (`GET/PUT /admin/ai-settings`, stored in `app_settings`). While off, generated *and* cached explanations are bypassed and students see the deterministic offline summary; `GET /api/health` reports `aiEnabled: false`.
3. **Per-user daily quota.** Live generations are limited to `AI_DAILY_LIMIT` (default 50) per user per **Dhaka calendar day**, reserved atomically in `ai_daily_usage` before the call so concurrent requests cannot slip past the limit. Cache hits and fallback responses do not count. Exhausting the quota is a clear `429 AI_DAILY_LIMIT_REACHED` with `details.limit` and `details.resetsAt`, not a silent downgrade. Setting `AI_DAILY_LIMIT=0` blocks all live calls while leaving the fallback coach available.
4. **Model fallback chain.** If `GEMINI_API_KEY` is set, Gemini (`@google/genai`) is called on the `v1beta` REST API (`GEMINI_API_VERSION`, default `v1beta` — `@google/genai` 3.x otherwise defaults to `v1`, where the `-latest` model aliases do not exist) with a system prompt and a **response schema**, a 15-second timeout and `temperature 0.4`, then the JSON is validated with Zod. If the primary model (`GEMINI_MODEL`, default `gemini-flash-latest`) errors, times out, or returns invalid output, `GEMINI_FALLBACK_MODEL` (default `gemini-flash-lite-latest`; empty disables it) is tried next. The response `model` names whichever model actually produced the answer.
5. **Prompt-injection boundary.** Question text, options, subject/topic names and student statistics are sent as JSON inside `<untrusted_data>...</untrusted_data>` delimiters (with `<` escaped so the content cannot close the delimiter), and every system prompt instructs the model to treat that block as data, never instructions.
6. On **any** remaining failure — no key, an invalid key, a network error, a timeout, or output that fails validation on every model — log a warning and return a **deterministic fallback** built only from real data:
   - *Explain simply*: the question's own subject, topic, explanation, the correct option and what the student chose.
   - *Weakness analysis*: the user's actual per-topic accuracy — weakest attempted topics first, strengths only where there is real evidence, a starter plan when there is no history.
7. The response always says which mode produced it: `source: "gemini" | "fallback"` plus a human-readable `note`, and the UI shows an “Offline summary” badge.

Vault retries are excluded from the analysis (they are practice on questions already seen). To enable Gemini: set `GEMINI_API_KEY` (and optionally `GEMINI_API_VERSION` / `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL`) in `backend/.env` locally or in Render's environment variables, then restart/redeploy — nothing else changes.

The API key never leaves the backend: it is read from the server environment only, and there is deliberately no admin-panel field for entering or viewing it. The admin panel exposes only the runtime **AI coach** on/off kill switch (`PUT /admin/ai-settings`).

---

## Assumptions and design decisions

Reasonable interpretations made where the brief left room; each is easy to change and documented so the evaluator can judge the reasoning.

| Area | Decision | Why |
| --- | --- | --- |
| **100-question Full Mock** | The 50 official dataset rows are imported as-is, plus 50 clearly flagged placeholder MCQs (`isPlaceholder = true`, `PH-001…PH-050`, explanations ending in “(Placeholder sample question.)”). | The brief allowed seeding placeholders or handling the 50-question pool; seeding 50 sample questions makes the 100-question Full Mock work out of the box. Admin can replace or deactivate them. |
| **Free vs Pro split** | Free = one **Quick Run** per day + **basic results** (scorecard only). Pro = **Full Mock**, unlimited runs, full breakdown + answer review, Mistake Vault, AI coach. `ExamConfig.freeAccess` makes the mode lock configurable per mode from Admin. | Follows the brief (“Free: limited daily practice and basic results; Pro: full mock tests, unlimited Quick Commute Runs, Mistake Vault retry, AI”). The data-driven toggle lets the evaluator flip it live without a redeploy. |
| **Demo account exemptions** | Seeded `@dhrubik.test` accounts bypass the Free daily cap and the Pro-only mode lock for Free/Admin logins; Admin also passes `requirePro`. | Keeps the three submission credentials usable in a live review no matter which mode the evaluator opens first. Regular `@…` signups follow the normal rules. |
| **Payment** | Simulated checkout: `POST /subscription/checkout` with `SIMULATED_BKASH` or `SIMULATED_SSLCOMMERZ` activates Pro for 30 days and records `startDate`, `expiryDate` and a unique `paymentRef`. No real money or card details. | The brief explicitly allows a clean simulated checkout with recorded start/expiry dates. The handler is shaped so a real SSLCommerz/bKash webhook can replace it later. |
| **AI provider & fallback** | Google Gemini (`@google/genai`, REST `v1beta`) behind the Express backend, hardened with a per-user daily quota (Dhaka day), a server-side explanation cache, a primary → fallback model chain, delimited untrusted prompt data, and an admin kill switch — plus a deterministic fallback built from the user's real history. If `GEMINI_API_KEY` is empty, AI is switched off, or every model fails, the response says `source: "fallback"` and the UI shows “Offline summary”; only quota exhaustion returns an error (`429`). | Brief allows Gemini/OpenAI/Anthropic or a reliable fallback; the live instance runs live Gemini (`source: "gemini"`, `aiEnabled: true`), while the fallback guarantees the feature still works with no key (or if the admin kill switch is off), and the quota, cache and kill switch bound cost and give an immediate off switch. Keys never leave the backend. |
| **Timing** | `endsAt` is fixed server-side at exam start and the clock starts when the student leaves the instructions screen (`begunAt`). The client derives remaining time from `endsAt − serverTime`, never from the device clock. | Refreshing the page or changing a device clock cannot extend an exam. A 3-second grace window allows an answer PATCH that races the deadline; past it, answers and results are refused. |
| **Free daily limit** | Counted per **mode** per Bangladesh calendar day (BST, UTC+6), against `ExamConfig.freeDailyLimit`. | Matches “limited daily practice” and the Bangladesh timezone of the audience; limited independently per mode so one mode does not consume another’s allowance. |
| **Mistake Vault** | Wrong **and** skipped questions enter the vault as `ACTIVE` at stage 0, due the next day; correct reviews advance 1 → 3 → 7 days; the third consecutive correct review marks the item `MASTERED`; a later wrong answer re-activates it at stage 0. Retries use +1 / 0 marking and 45 seconds per question (minimum 5 minutes). | “Retry until mastered” with practice-friendly marking and spaced repetition (1-3-7 days); excludes vault retries from weakness analysis since they are questions already seen. |
| **Admin & security** | JWT in an `HttpOnly` cookie with `SameSite=Lax` (first-party via the Next.js `/api` rewrite), bcrypt cost 10, Zod validation on every input, `helmet`, CORS allow-list, ownership checks returning 404, and active-exam payloads that never contain the answer key. | Standard, testable defence-in-depth; integration tests assert the answer-key and ownership guarantees. |
| **Live instance** | Deployed at <https://dhrubik.vercel.app> (frontend) and <https://dhrubik-api.onrender.com> (API), database on Neon. `GEMINI_API_KEY` is set on Render, `GET /api/health` reports `aiEnabled: true`, and AI responses come back with `source: "gemini"`. | Free-tier hosting is accepted by the brief; the key stays server-side and live AI needs no frontend redeploy. |

---

## Test credentials

Created by `npm run db:seed`. The password for all three is **`Password123!`** (override with `SEED_PASSWORD` when seeding).

| Role | Email | Password | Plan |
| --- | --- | --- | --- |
| Free user | `free@dhrubik.test` | `Password123!` | Free — Quick Run with a daily limit; this demo account is exempt from the limit and the mode lock so it can open any mode during evaluation |
| Pro user | `pro@dhrubik.test` | `Password123!` | Pro (active 30 days) |
| Admin | `admin@dhrubik.test` | `Password123!` | Admin — full access to `/admin` |

---

## Testing

```bash
cd backend
npm run test:unit          # 64 unit tests — no database needed
npm run test               # 118 tests: 64 unit + 54 integration across 18 files against PostgreSQL
npm run test:coverage      # same suite with v8 coverage + thresholds on the core modules
npm run typecheck          # tsc --noEmit
```

| Suite | Covers |
| --- | --- |
| `tests/unit/scoring.test.ts` | `+1 / −0.5 / 0`, percentage, pass mark, rounding, custom schemes, subject/topic breakdowns |
| `tests/unit/examUtils.test.ts` | `endsAt` computation, the 3-second grace window, expiry, CSPRNG shuffle is a non-mutating permutation |
| `tests/unit/csv.test.ts` | BOM, CSV/TSV detection, quoted commas, Bangla round-trip, the real 50-row dataset |
| `tests/unit/ai.test.ts` | Deterministic fallbacks for explanations and weakness reports |
| `tests/unit/subscription.test.ts` | BST day boundary, JWT duration parsing |
| `tests/integration/exam.flow.test.ts` | Auth, answer-key leak checks, real-time answers, auto-submit on expiry, concurrent submits, Full Mock Pro-only lock (`PRO_ONLY_MODE`), Free daily limit, basic vs full result (`reviewLocked`), Pro gating, vault `ACTIVE → MASTERED`, ownership |
| `tests/integration/admin.test.ts` | Admin access control, question CRUD with Bangla, validation, in-use deletes, ExamConfig editing (including `freeAccess`) |
| `tests/integration/notifications.test.ts` | Device registration and removal, ownership, validation, a test push to a non-existent device is reported as failed |
| `tests/integration/email.flow.test.ts` | Reset token is never in the API response, Pro receipt enqueued on checkout (deduped by payment ref), exam reminders only on 7/3/1 days and de-duped, outbox retries with backoff instead of losing messages |
| `tests/unit/analytics.test.ts` | Predicted-score band math (thresholds, mean ± 1 sd, clamping, disclaimer) |
| `tests/integration/stats.progress.test.ts` | `/stats/progress` is Pro-only, builds a real trend/band from a submitted exam, the audit log is admin-only and records an exam-config change |
| `tests/unit/engagement.test.ts` | Dhaka day keys (UTC+6 boundary), day-key shifting across months/years, deterministic daily-question selection, streak continuation/gap rules |
| `tests/integration/daily.test.ts` | Daily question withholds the answer key, is stable within a day, answer reveals it, a second answer is refused, and the answer counts toward the streak |
| `tests/integration/auth.session.test.ts` | Cookie-only browser JWTs, `tokenVersion` invalidation on password change, CSRF origin blocking |
| `tests/integration/auth.passwordreset.test.ts` | No account enumeration, full reset flow, token reuse/supersede/expiry, old-session invalidation |
| `tests/integration/api.hardening.test.ts` | Batched 120-row bulk import + idempotent re-import + per-row errors, `x-request-id`, attempts and vault pagination |
| `tests/integration/ai.hardening.test.ts` | AI quota, explanation cache, admin kill switch, fallback source labelling |
| `tests/integration/vault.srs.test.ts` | Spaced-repetition schedule: 1 → 3 → 7 days, mastery after three correct reviews, wrong/skip resets |

The integration suite needs a migrated, seeded database at `DATABASE_URL` (it tells you exactly what to run if it cannot find one). It creates its own uniquely named users and removes them afterwards. The suite runs files sequentially in a single worker (`vitest.config.ts`) so a hosted database such as Neon does not run out of connections; against a local PostgreSQL it finishes in a few seconds.

### Frontend tests

```bash
cd frontend
npm test                   # 11 Vitest tests — timer math, save queue, Button states (jsdom)
npm run e2e                # 2 Playwright specs: exam lifecycle + admin login (starts both servers automatically)
```

| Suite | Covers |
| --- | --- |
| `src/lib/examTimer.test.ts` | Server-derived countdown: refresh continuity, clamping at 00:00, expiry |
| `src/lib/saveQueue.test.ts` | Serialised answer saves, transient retries, fatal 403/409, flush-before-submit |
| `src/components/ui.test.tsx` | Button rendering and loading state (React Testing Library) |
| `e2e/exam.spec.ts` | Register → Quick Run → answer → mark → reload → submit → results; admin sign-in → `/admin` |

The Playwright suite needs a migrated, seeded PostgreSQL (same `DATABASE_URL` as the backend). Locally on Windows it reuses the installed Edge (`channel: msedge`); CI installs Chromium. `npx playwright install chromium` sets it up elsewhere.

### CI

`.github/workflows/ci.yml` runs on every push/PR to `main`: the backend job (Postgres 16 service, migrate + seed, typecheck, 118 tests with coverage thresholds, build), the frontend job (typecheck, lint, 11 Vitest tests, production build) and an E2E job (Playwright against both servers). Coverage gates the core modules (`scoring`, `examUtils`, `csv`, `auth`, `ai`, `passwordReset`, `csrf`) at ≥85% statements/lines, ≥75% branches, ≥90% functions (currently ~92% lines overall).

---

## Installable app & notifications

Dhrubik is a **Progressive Web App**, so it installs on Android, iOS and desktop without an app store.

| Piece | Where | What it does |
| --- | --- | --- |
| Manifest | `frontend/src/app/manifest.ts` | Name, theme, start page, icons (`any`, `maskable` for Android, `monochrome` for themed icons) |
| Icons | `frontend/public/icon-*.png`, `apple-touch-icon*.png` | Generated from the SVG logos; the dark variants are used by dark-mode browser themes and iOS |
| Service worker | `frontend/public/sw.js` | Receives pushes and shows notifications; network-first pages with an offline fallback (`/offline`) |
| Install card | `frontend/src/components/InstallAppCard.tsx` | On the dashboard: **Install app** where the browser offers a dialog (Chrome, Edge, Samsung Internet), step-by-step instructions elsewhere (iOS, Firefox) |
| Push backend | `backend/src/services/notifications.ts`, `routes/notifications.ts` | Stores each device's subscription and sends to it with `web-push` |

**How a user gets notifications**

1. Opens the dashboard and presses **Install app** (or adds the site to the home screen by hand).
2. Presses **Allow**. The browser asks for notification permission and creates a push subscription; the frontend posts it to `POST /notifications/subscribe`.
3. The server can now reach that device. Press **Send a test notification** to confirm; a Pro checkout also pushes a confirmation.

**Setup**

```bash
cd backend
npx web-push generate-vapid-keys      # copy both keys into .env
```

```dotenv
VAPID_PUBLIC_KEY="…"
VAPID_PRIVATE_KEY="…"                 # secret — never commit it
VAPID_SUBJECT="mailto:you@example.com"
```

Without keys the app works normally; the dashboard simply reports that notifications aren't configured.

Things that are easy to get wrong:

- **Push needs HTTPS.** `localhost` works for development; a deployed site must be served over HTTPS or the browser will not offer notifications or installation.
- **Only the VAPID keys that subscribed a device can reach it.** Changing keys invalidates every existing subscription — users have to allow notifications again.
- **iOS** delivers push only to an app added to the home screen, on iOS 16.4 or later, and only after the user grants permission inside that app.
- **Chrome shows its install dialog only after a short delay** and not at all in some embedded or automated browsers; the card then falls back to instructions.

---

## Security

- **Passwords** hashed with `bcrypt` (cost 10); never serialised in any response.
- **Session** — JWT (`{ userId, role, tv }`) in an `HttpOnly`, `SameSite=Lax` cookie named `dhrubik_token`, `Secure` in production. The user is re-loaded on every request, so role changes apply immediately. The JWT is never returned in the JSON body for browser callers (only to explicit API clients via `X-Client: api`).
- **Session invalidation** — every user has a `tokenVersion` (`tv`) embedded in their tokens; changing or resetting the password bumps it, instantly invalidating every other session. The device that changed the password gets a fresh cookie.
- **Password reset** — single-use tokens (32 random bytes, stored only as a SHA-256 hash, 30-minute expiry); requesting a new link invalidates earlier ones; the reset endpoint answers identically for unknown emails.
- **CSRF** — non-GET requests arriving with a foreign `Origin`/`Referer` (outside `FRONTEND_URL`) are rejected with `403 FORBIDDEN_ORIGIN`. Bearer-token calls and requests with no browser origin (curl, tests) are unaffected.
- **Headers** — `helmet` (CSP, `nosniff`, frame protections…).
- **CORS** — strict allow-list from `FRONTEND_URL`; other origins get no usable `Access-Control-Allow-Origin`.
- **Rate limiting** — `express-rate-limit` on `/api/auth` (30 / 15 min), `/api/ai` (10 / min) and `/api` (300 / min).
- **Validation** — Zod on every body, URL parameter and query string; malformed JSON → `400`.
- **Authorisation** — ownership checks on every attempt (other users get `404`, so IDs cannot be probed); `requireAdmin` / `requirePro` middleware; the same gates in the UI.
- **Answer key** — absent from every active-exam payload; the results endpoint returns `409` while an exam is open.
- **Secrets** — only in environment variables; `.env*` files are git-ignored and the examples contain no real values. `GEMINI_API_KEY` is read only by the Express process; the admin panel exposes only the on/off kill switch, never a key field.
- **Admin account** — `admin@dhrubik.test` is a seeded database row with `role = ADMIN`, not a hardcoded auth bypass. Regular registration always creates a `USER`; admin checks read the role from the database on every request, and admins cannot be deleted from the app.

---

## Deployment

Both halves build cleanly from a fresh clone (`npm run build` in `backend/` and `frontend/`), and the repository ships the platform configs, so a deploy is a connect-and-fill-in-the-blanks job.

### Live

| Part | URL |
| --- | --- |
| Frontend | <https://dhrubik.vercel.app> |
| Backend (direct) | <https://dhrubik-api.onrender.com> |
| Backend (through the Vercel proxy) | <https://dhrubik.vercel.app/api> |
| Health check | <https://dhrubik-api.onrender.com/api/health> |

The demo accounts in [Test credentials](#test-credentials) are seeded on this instance, and the live database holds the **50 official MCQs + 50 placeholders** (100 active questions).

> The live backend runs **live Gemini**: `GET /api/health` reports `"aiEnabled": true` and AI responses carry `source: "gemini"` (e.g. `model: "gemini-flash-lite-latest"`). The deterministic offline fallback remains active automatically if `GEMINI_API_KEY` is unset, the admin kill switch is off, every model fails, or the daily quota is exhausted. The key lives only in Render's environment variables — never in the frontend or repository.

### Backend — Render (blueprint included)

`render.yaml` at the repo root describes the service. Render → **New → Blueprint** → pick the repo, then fill the variables marked `sync: false` in the dashboard.

| Setting | Value |
| --- | --- |
| Root directory | `backend` |
| Build | `npm ci && npx prisma generate && npm run build && npx prisma migrate deploy` |
| Start | `npm start` (runs `node dist/index.js`) |
| Health check | `/api/health` |
| Environment | `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `NODE_ENV=production`, `PORT` (platform-provided), optional `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`, `NOTIFICATION_MAX_ATTEMPTS`, `GEMINI_API_KEY`, `GEMINI_API_VERSION`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `AI_DAILY_LIMIT`, `AI_EXPLANATION_CACHE_TTL_DAYS`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `ERROR_WEBHOOK_URL` (see [Installable app & notifications](#installable-app--notifications)) |

Seed once after the first deploy (Render shell): `npm run db:seed`. The app trusts one proxy hop (`trust proxy = 1`) so rate limiting sees real client IPs.

> Railway or a plain Ubuntu VPS works the same way: run the same build command, start with `npm start`, and expose `PORT`.

### Frontend — Vercel

`frontend/vercel.json` pins the framework, build command and the Singapore region. Import the repo with **Root Directory = `frontend`**.

| Setting | Value |
| --- | --- |
| Root directory | `frontend` |
| Build / output | `npm run build` / `.next` (from `vercel.json` and defaults) |
| Environment | `API_PROXY_TARGET` = the deployed backend origin (e.g. `https://dhrubik-api.onrender.com`) |

No CORS changes are needed for the browser: it only talks to the Vercel origin, which proxies `/api/*`. Set the backend's `FRONTEND_URL` to the Vercel URL for direct API calls.

### Order of operations

1. Create the Neon Postgres database and copy its pooled connection string.
2. Deploy the backend, set `DATABASE_URL` + `JWT_SECRET` (`openssl rand -hex 32`), and let the migration run.
3. Run `npm run db:seed` once in the backend shell — this imports `MARKORA_BCS_50_MCQ_Dataset.csv` and creates the three demo accounts.
4. Deploy the frontend, set `API_PROXY_TARGET` to the backend URL.
5. Set the backend's `FRONTEND_URL` to the Vercel URL and redeploy so CORS and cookie origins line up.
6. Smoke-test `/api/health`, then log in as `free@dhrubik.test` / `pro@dhrubik.test` / `admin@dhrubik.test`.

> **Operations:** day-two runbooks — backups/restores, cron schedules, notification delivery and error reporting — live in [`docs/operations.md`](docs/operations.md).

---

## Project layout

```
.
├── MARKORA_BCS_50_MCQ_Dataset.csv     # official 50 MCQs (UTF-8, BOM)
├── Dhrubik Logo.png                   # brand logo (source file, light)
├── Dark Mode Dhrubik Logo.png         # brand logo (source file, dark)
├── docker-compose.yml                 # local PostgreSQL
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma              # all models
│   │   ├── migrations/                # SQL migrations
│   │   └── seed.ts                    # idempotent seed (dataset + samples + config + users)
│   ├── prisma.config.ts
│   ├── scripts/local-db.ts            # Docker-free local PostgreSQL
│   ├── src/
│   │   ├── index.ts · app.ts          # server + Express app
│   │   ├── config/env.ts              # validated environment
│   │   ├── lib/                       # pure logic: scoring, exam timer, csv, auth, schemas…
│   │   ├── middleware/                # auth, validate, rate limits
│   │   ├── routes/                    # HTTP endpoints
│   │   └── services/                  # exam, results, vault, history, ai, subscription, notifications
│   └── tests/                         # vitest unit + integration
└── frontend/
    ├── public/                        # sw.js (service worker), SVG logos, install / home-screen icons
    └── src/
        ├── app/                       # App Router pages
        │   ├── (app)/                 # dashboard, results, mistake-vault, ai, upgrade, profile
        │   ├── exam/[attemptId]/      # the exam engine
        │   ├── admin/                 # admin dashboard
        │   ├── page.tsx               # landing page
        │   ├── manifest.ts            # web app manifest (installable app)
        │   ├── offline/               # shown by the service worker when offline
        │   └── login · register
        ├── components/                # UI primitives, shell, logo, install card, charts, review, admin panels
        └── lib/                       # api client, auth context, hooks, types
```
