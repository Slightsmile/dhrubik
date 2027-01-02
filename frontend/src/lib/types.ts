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
  /** Consecutive correct vault reviews (0–2); a miss resets it to 0. */
  stage: number;
  status: "ACTIVE" | "MASTERED";
  lastAttemptedAt: string;
  /** Reviewable from this moment onwards (server time). */
  dueAt: string;
  /** True when ACTIVE and due — part of the "due today" queue. */
  due: boolean;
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

export interface VaultCounts {
  active: number;
  mastered: number;
  total: number;
  /** Active items whose review is due today. */
  due: number;
  /** Earliest next review among active items; null when the vault is clear. */
  nextDueAt: string | null;
}

export interface VaultResponse {
  items: VaultItem[];
  counts: VaultCounts;
}

export interface VaultPreview {
  counts: VaultCounts;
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
  /** True when a previously generated explanation was reused. */
  cached?: boolean;
  note: string;
}

// ── Analytics & progress ─────────────────────────────────────────────────────

export interface ProgressScorePoint {
  attemptId: string;
  startedAt: string;
  mode: "FULL_MOCK" | "QUICK_RUN";
  percentage: number;
}

export interface ProgressSubjectPoint {
  subject: string;
  accuracy: number;
  attempted: number;
}

export interface ProgressPrediction {
  low: number;
  high: number;
  note: string;
}

export interface ProgressReport {
  trend: ProgressScorePoint[];
  subjects: ProgressSubjectPoint[];
  overallAccuracy: number;
  prediction: ProgressPrediction | null;
}

// ── Engagement: question of the day ─────────────────────────────────────────

export interface DailyQuestionView {
  id: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  subject: string;
  topic: string;
  isPlaceholder: boolean;
}

export interface DailyAnswerReveal {
  selectedOption: Option;
  isCorrect: boolean;
  correctAnswer: Option;
  explanation: string;
}

export interface DailyResponse {
  day: string;
  streak: number;
  question: DailyQuestionView;
  answered: DailyAnswerReveal | null;
}

export interface DailyAnswerResponse {
  isCorrect: boolean;
  correctAnswer: Option;
  explanation: string;
  streak: number;
}
