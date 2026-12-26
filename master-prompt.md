# MASTER PROMPT: AI-Powered BCS Preliminary Online Examination Platform (MARKORA SOLUTIONS)

You are a Senior Full-Stack Software Engineer building a production-ready, mobile-first **AI-Powered BCS Preliminary Online Examination Platform** for the **MARKORA SOLUTIONS** technical assessment.

Build this **phase-by-phase**. At the end of each phase, stop, summarize what was built, list exact files changed, verify zero TypeScript/build errors, and provide a suggested Git commit message so the repository maintains a clean daily commit history.

---

## 1. Tech Stack & Architecture
- **Monorepo / Repo Structure:**
  - `frontend/` — Next.js (App Router, TypeScript), Tailwind CSS, Lucide Icons, Recharts (analytics charts). Deployed on Vercel.
  - `backend/` — Node.js + Express + TypeScript, Prisma ORM, PostgreSQL (UTF-8, Neon/Supabase compatible), Zod validation, `bcrypt`, JWT (`HttpOnly`, `SameSite=Lax` cookie + Bearer header support for testing). Deployed on Render / Railway / Ubuntu VPS.
- **UI/UX Direction:** Minimalist, editorial, high-contrast, thumb-friendly mobile-first design. Clean typography supporting both Bangla (UTF-8, e.g., `Noto Sans Bengali` / `Hind Siliguri`) and English (`Inter`). No cluttered dashboards or generic purple-gradient AI templates.
- **AI Integration:** Backend-only Gemini API (`@google/genai`) with a clean deterministic **mock/fallback service** if `GEMINI_API_KEY` is missing or rate-limited. API keys must NEVER be exposed to the frontend.

---

## 2. Dataset Specification (`MARKORA_BCS_50_MCQ_Dataset.csv`)
The dataset is UTF-8 encoded (may be comma-separated CSV or tab-separated TSV with optional BOM `\uFEFF`). Columns:
`id, subject, topic, question, option_a, option_b, option_c, option_d, correct_answer, explanation`

Example row:
`1	Bangla Language & Literature	Literature	‘গীতাঞ্জলি’ কাব্যগ্রন্থের রচয়িতা কে?	জসীমউদ্‌দীন	কাজী নজরুল ইসলাম	রবীন্দ্রনাথ ঠাকুর	জীবনানন্দ দাশ	C	রবীন্দ্রনাথ ঠাকুর ‘গীতাঞ্জলি’ রচনা করেন।`

**100-Question Full Mock Handling:**
- Import all 50 official MCQs into PostgreSQL idempotently using `externalId` (unique) and `isPlaceholder: false`.
- Seed 50 clearly marked placeholder BCS-style MCQs (`isPlaceholder: true`) so the 100-question Full Mock Exam works seamlessly out of the box (configurable by Admin in `exam_configs`). Document this clearly in `README.md`.

---

## 3. Core Database Schema (Prisma + PostgreSQL)
Design and implement these models:
- `User`: `id`, `name`, `email` (unique), `passwordHash`, `role` (`USER` | `ADMIN`), `targetBcsBatch` (e.g., `"47th BCS"`), `createdAt`, `updatedAt`
- `Subscription`: `id`, `userId` (unique FK), `plan` (`FREE` | `PRO`), `status` (`ACTIVE` | `EXPIRED`), `startDate`, `expiryDate`, `paymentRef`, `paymentMethod` (`SIMULATED_BKASH` | `SIMULATED_SSLCOMMERZ`)
- `Subject`: `id`, `name` (unique, UTF-8)
- `Topic`: `id`, `subjectId` (FK), `name` (UTF-8), unique on `[subjectId, name]`
- `Question`: `id`, `externalId` (nullable unique), `subjectId`, `topicId`, `question`, `optionA`, `optionB`, `optionC`, `optionD`, `correctAnswer` (`A`|`B`|`C`|`D`), `explanation`, `isPlaceholder` (default `false`), `isActive` (default `true`), `createdAt`, `updatedAt`
- `ExamConfig`: `id`, `mode` (`FULL_MOCK` | `QUICK_RUN`, unique), `questionCount` (`100` | `50`), `durationMinutes` (`60` | `30`), `marksCorrect` (`1.0`), `marksWrong` (`-0.5`), `passPercentage` (`40`), `freeDailyLimit` (`1`)
- `ExamAttempt`: `id`, `userId`, `mode` (`FULL_MOCK` | `QUICK_RUN` | `MISTAKE_VAULT`), `status` (`IN_PROGRESS` | `SUBMITTED`), `startedAt`, `endsAt`, `submittedAt`, `totalQuestions`, `correctCount`, `incorrectCount`, `unansweredCount`, `score`, `percentage`, `passed`
- `AttemptAnswer`: `id`, `attemptId`, `questionId`, `selectedOption` (nullable `A`|`B`|`C`|`D`), `isMarkedForReview` (default `false`), `isCorrect` (nullable boolean, computed only on submit), unique on `[attemptId, questionId]`
- `MistakeVault`: `id`, `userId`, `questionId`, `wrongCount`, `status` (`ACTIVE` | `MASTERED`), `lastAttemptedAt`, unique on `[userId, questionId]`

---

## 4. Phase-by-Phase Implementation Plan

### Phase 1: Project Setup, Schema & Seed Script (Day 1)
1. Initialize `frontend/` (Next.js App Router + Tailwind + TypeScript) and `backend/` (Express + TypeScript + Prisma + Zod).
2. Create `prisma/schema.prisma` with all models above.
3. Build an idempotent `prisma/seed.ts` script that:
   - Reads `MARKORA_BCS_50_MCQ_Dataset.csv` (auto-detecting `,` or `\t`, stripping BOM, preserving UTF-8 Bangla).
   - Upserts subjects, topics, and all 50 official questions (`isPlaceholder: false`).
   - Seeds 50 clearly marked placeholder questions (`isPlaceholder: true`) to reach 100 total.
   - Seeds default `ExamConfig` records (`FULL_MOCK`: 100Q / 60m, `QUICK_RUN`: 50Q / 30m, `+1` / `-0.5` / `0`).
   - Seeds 3 test accounts: Free User (`free@markora.test`), Pro User (`pro@markora.test`), and Admin (`admin@markora.test`).
4. Create `.env.example` files for both `frontend/` and `backend/` (zero real keys).

### Phase 2: Authentication, Profile & Subscription Backend (Day 2)
1. Implement `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
   - Hash passwords with `bcrypt` (cost factor 10).
   - Sign JWT containing `{ userId, role }`; set `HttpOnly`, `SameSite=Lax`, `Secure` (in prod) cookie AND accept `Authorization: Bearer <token>`.
2. Implement `PUT /api/profile` (update name, target BCS batch).
3. Implement `POST /api/subscription/checkout` (simulated bKash / SSLCommerz checkout) that upgrades a user to `PRO`, sets `startDate` and `expiryDate` (+30 days), and records a unique `paymentRef`.
4. Middleware: `requireAuth`, `requireAdmin`, `requirePro`, and Free-plan daily exam limit enforcement (`GET /api/subscription/status`).

### Phase 3: Question Bank API & Mobile-First Exam Engine (Day 3)
1. Build Admin/Public Question read APIs (never leak `correctAnswer` or `explanation` on active exam endpoints).
2. Implement Exam Lifecycle endpoints:
   - `POST /api/exams/start` — validates plan/daily limit, picks randomized questions matching `ExamConfig`, computes `endsAt = now + durationMinutes` (UTC), creates `ExamAttempt` and `AttemptAnswer` rows.
   - `GET /api/exams/:attemptId` — returns attempt state, questions (WITHOUT `correctAnswer`/`explanation`), saved answers, review flags, and server `endsAt` + `serverTime`.
   - `PATCH /api/exams/:attemptId/answer` — saves/changes `selectedOption` or toggles `isMarkedForReview` in real time. Rejects updates if `status === SUBMITTED` or `now > endsAt + 3s grace`.
3. Build Mobile-First Exam UI:
   - Top bar with refresh-proof countdown timer calculated from server `endsAt - Date.now()` (synced on mount & refresh).
   - Thumb-friendly Quick Commute Run layout with large tap targets (`min-h-12`).
   - Previous / Next buttons, Mark for Review toggle, and a toggleable Question Status Palette (Answered, Unanswered, Marked for Review, Current).
   - Confirmation modal before manual submission; automatic submit when timer hits `00:00`.

### Phase 4: Exam Submission, Marking Logic & Results (Day 4)
1. Implement `POST /api/exams/:attemptId/submit`:
   - Runs inside a Prisma transaction (`$transaction`).
   - Server-side scoring: Correct = `+marksCorrect` (`+1`), Incorrect = `marksWrong` (`-0.5`), Unanswered = `0`.
   - Computes `score`, `percentage`, `passed`, `correctCount`, `incorrectCount`, `unansweredCount`.
   - Upserts every wrong or skipped question into `MistakeVault` with `status: 'ACTIVE'`.
   - Automatically triggers submission if a user fetches an expired `IN_PROGRESS` attempt.
2. Build Results & Analytics page:
   - Overall score card (Score, Percentage, Pass/Fail badge, Correct/Incorrect/Unanswered counts).
   - Subject-wise and Topic-wise accuracy breakdown with clean horizontal bars/charts.
   - Full answer review with Bangla/English explanations for each question.

### Phase 5: Mistake Vault & Backend AI Features (Day 5)
1. **Mistake Vault (Pro):**
   - `GET /api/mistake-vault` — lists `ACTIVE` and `MASTERED` questions with `wrongCount`.
   - `POST /api/mistake-vault/retry` — starts a focused practice quiz from active mistakes.
   - When a user answers a Mistake Vault question correctly, mark it `MASTERED`.
2. **AI Service (Pro, Backend-Only):**
   - `POST /api/ai/explain` — accepts `{ questionId, selectedOption }` and returns a simple, beginner-friendly explanation with a memorable example/mnemonic.
   - `GET /api/ai/weakness-analysis` — analyzes the user's subject/topic history and returns a structured weakness report and 7-day personalized study plan.
   - **Fallback Mode:** Wrap Gemini API call in `try/catch`; if `GEMINI_API_KEY` is absent, invalid, or times out, return a deterministic, well-formatted mock response built from the question's actual subject, topic, and explanation so the feature ALWAYS works reliably.
3. Add the `"Explain Simply with AI"` button directly on incorrectly answered questions in the Results screen (Pro-gated with a clean upgrade prompt for Free users).

### Phase 6: Admin Dashboard, Security Hardening & Testing (Day 6)
1. Build Admin Dashboard (`/admin`, protected by `requireAdmin` on backend and frontend):
   - CRUD for MCQs (UTF-8 Bangla/English), Subjects, and Topics.
   - Read-only tables for Users, Subscriptions, and Exam Results.
   - Config form to edit `ExamConfig` (`durationMinutes`, `questionCount`, `marksCorrect`, `marksWrong`, `freeDailyLimit`).
2. Security & Reliability Checklist:
   - `helmet`, strict CORS (`FRONTEND_URL`), `express-rate-limit` on auth and AI routes.
   - Zod validation on every request body/param; consistent JSON error responses (`{ error, details? }`).
   - Verify no `correctAnswer` leaks during `IN_PROGRESS` exams.
3. Add automated unit/integration tests (scoring calculation `+1 / -0.5 / 0`, timer expiration, Pro vs. Free gating, Mistake Vault transition to `MASTERED`).

### Phase 7: Deployment, Documentation & Final Polish (Day 7)
1. Ensure clean production builds (`npm run build` in both `frontend/` and `backend/`).
2. Generate comprehensive root `README.md` covering:
   - Tech stack rationale & architecture overview.
   - Local setup steps & seed command (`MARKORA_BCS_50_MCQ_Dataset.csv` import + 50 placeholders explanation).
   - Database schema diagram (Mermaid or clear table).
   - Complete API endpoint documentation.
   - Brief notes on: subscription restrictions, Mistake Vault retry logic, AI integration & fallback mode.
   - Test credentials table (Free user, Pro user, Admin).

---

## Start Execution
Begin with **Phase 1: Project Setup, Schema & Seed Script**. Show the folder structure, `prisma/schema.prisma`, `prisma/seed.ts`, and `.env.example` files first.