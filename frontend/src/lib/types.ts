/** Shared API response shapes (camelCase, as returned by the Express API). */

export type Role = "USER" | "ADMIN";
export type ExamMode = "FULL_MOCK" | "QUICK_RUN" | "MISTAKE_VAULT";
export type AttemptStatus = "IN_PROGRESS" | "SUBMITTED";
export type Option = "A" | "B" | "C" | "D";
export type ConfigMode = Extract<ExamMode, "FULL_MOCK" | "QUICK_RUN">;

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  targetBcsBatch: string | null;
  examDate?: string | null;
  createdAt?: string;
}

export interface PlanInfo {
  plan: "FREE" | "PRO";
  isActivePro: boolean;
  subscription: {
    status: "ACTIVE" | "EXPIRED";
    startDate: string;
    expiryDate: string;
    paymentMethod: "SIMULATED_BKASH" | "SIMULATED_SSLCOMMERZ";
  } | null;
}

export interface MeResponse {
  user: User;
  plan: PlanInfo;
}

export interface AttemptSummary {
  id: string;
  mode: ExamMode;
  status: AttemptStatus;
  startedAt: string;
  endsAt: string;
  submittedAt: string | null;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  score: number;
  percentage: number;
  passed: boolean;
  expired?: boolean;
}

export interface ExamQuestion {
  id: string;
  position: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  subjectId: string;
  subject: string;
  topicId: string;
  topic: string;
  isPlaceholder: boolean;
  selectedOption: Option | null;
  isMarkedForReview: boolean;
}

export interface ExamSession {
  attempt: AttemptSummary & { serverTime: string };
  config: { marksCorrect: number; marksWrong: number; passPercentage: number };
  questions: ExamQuestion[];
  needsBegin?: boolean;
}

export interface ExamConfigView {
  mode: ConfigMode;
  questionCount: number;
  durationMinutes: number;
  marksCorrect: number;
  marksWrong: number;
  passPercentage: number;
  freeDailyLimit: number;
  /** False for Pro-only modes; the Free plan cannot start them. */
  freeAccess: boolean;
  availableQuestions: number;
  usedToday: number;
  inProgressId: string | null;
}

export interface ExamConfigs {
  isActivePro: boolean;
  usedToday: Record<string, number>;
  resetsAt: string;
  configs: ExamConfigView[];
}

// ── Results ──────────────────────────────────────────────────────────────────

export interface BreakdownRow {
  id: string;
  name: string;
  subjectId?: string;
  subject?: string;
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  /** Correct ÷ answered, as a percentage. */
  accuracy: number;
  score: number;
}

export interface ReviewAnswer {
  questionId: string;
  position: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: Option;
  selectedOption: Option | null;
  isCorrect: boolean;
  isMarkedForReview: boolean;
  explanation: string;
  isPlaceholder: boolean;
  subjectId: string;
  subject: string;
  topicId: string;
  topic: string;
}

export interface AttemptResult {
  attempt: AttemptSummary;
  marking: { marksCorrect: number; marksWrong: number; passPercentage: number };
  /** True when the caller gets the basic scorecard only (Free plan). */
  reviewLocked: boolean;
  breakdown: { subjects: BreakdownRow[]; topics: BreakdownRow[] };
  answers: ReviewAnswer[];
}

// ── Mistake Vault ────────────────────────────────────────────────────────────

export interface VaultItem {
  id: string;
  questionId: string;
  wrongCount: number;
  status: "ACTIVE" | "MASTERED";
  lastAttemptedAt: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: Option;
  explanation: string;
  isPlaceholder: boolean;
  subject: string;
  topic: string;
}

export interface VaultResponse {
  items: VaultItem[];
  counts: { active: number; mastered: number; total: number };
}

export interface VaultPreview {
  counts: { active: number; mastered: number; total: number };
}

// ── AI ───────────────────────────────────────────────────────────────────────

export interface AreaNote {
  name: string;
  subject?: string;
  accuracy: number;
  attempted: number;
  note: string;
}

export interface StudyDay {
  day: number;
  focus: string;
  tasks: string[];
}

export interface WeaknessReport {
  summary: string;
  overallAccuracy: number;
  weaknesses: AreaNote[];
  strengths: AreaNote[];
  studyPlan: StudyDay[];
}

export interface Explanation {
  simple: string;
  example: string;
  mnemonic: string;
}

export interface AiResult<T> {
  data: T;
  source: "gemini" | "fallback";
  model?: string;
  note: string;
}
