/**
 * Per-user progress analytics: score trend, per-subject trend, and a
 * "predicted score band" with an honest sample-size disclaimer (hidden until
 * there is enough data). Pure functions so the prediction math is unit-testable.
 */
import { prisma } from "../lib/prisma";

export interface ScorePoint {
  attemptId: string;
  startedAt: string;
  mode: "FULL_MOCK" | "QUICK_RUN";
  percentage: number;
}

export interface SubjectPoint {
  subject: string;
  accuracy: number;
  attempted: number;
}

export interface ProgressReport {
  /** Last N submitted marks (chronological), oldest first. */
  trend: ScorePoint[];
  /** Accuracy per subject across submitted exams. */
  subjects: SubjectPoint[];
  /** Latest overall accuracy across answered questions, 0–100. */
  overallAccuracy: number;
  /** Estimated band for the next real exam, or null when there is not enough data. */
  prediction: { low: number; high: number; note: string } | null;
}

const MIN_ATTEMPTS_FOR_PREDICTION = 3;
const MIN_QUESTIONS_FOR_PREDICTION = 30;

/** True when the band is worth showing and how confident we are. */
export function predictedBand(
  attempts: number,
  answeredQuestions: number,
  percentages: number[],
): { low: number; high: number; note: string } | null {
  if (attempts < MIN_ATTEMPTS_FOR_PREDICTION || answeredQuestions < MIN_QUESTIONS_FOR_PREDICTION) {
    return null;
  }
  const mean = percentages.reduce((a, b) => a + b, 0) / percentages.length;
  const variance = percentages.reduce((a, b) => a + (b - mean) ** 2, 0) / percentages.length;
  const sd = Math.sqrt(variance);
  // A deliberately wide band: one standard deviation around the mean, clamped
  // to valid percentages. Real exams vary; this is an estimate, not a promise.
  const low = Math.max(0, Math.round(mean - sd));
  const high = Math.min(100, Math.round(mean + sd));
  return { low, high, note: "Estimated from your recent exams — not a guarantee." };
}

export async function getProgressReport(userId: string): Promise<ProgressReport> {
  const attempts = await prisma.examAttempt.findMany({
    where: { userId, status: "SUBMITTED", mode: { in: ["FULL_MOCK", "QUICK_RUN"] } },
    orderBy: { startedAt: "asc" },
    select: { id: true, startedAt: true, mode: true, percentage: true, incorrectCount: true, unansweredCount: true, correctCount: true },
    take: 50,
  });
  // The filter above guarantees mode is never MISTAKE_VAULT.
  const trend: ScorePoint[] = attempts.map((a) => ({
    attemptId: a.id,
    startedAt: a.startedAt.toISOString(),
    mode: a.mode as ScorePoint["mode"],
    percentage: a.percentage,
  }));

  const answers = await prisma.attemptAnswer.findMany({
    where: { attempt: { userId, status: "SUBMITTED", mode: { in: ["FULL_MOCK", "QUICK_RUN"] } } },
    select: { isCorrect: true, question: { select: { subject: { select: { name: true } } } } },
  });

  const bySubject = new Map<string, { correct: number; total: number }>();
  for (const a of answers) {
    const name = a.question.subject.name;
    const cur = bySubject.get(name) ?? { correct: 0, total: 0 };
    cur.total++;
    if (a.isCorrect) cur.correct++;
    bySubject.set(name, cur);
  }
  const subjects: SubjectPoint[] = [...bySubject.entries()]
    .map(([name, v]) => ({ subject: name, accuracy: v.total ? Math.round((v.correct / v.total) * 1000) / 10 : 0, attempted: v.total }))
    .sort((a, b) => b.attempted - a.attempted || a.accuracy - b.accuracy);

  const answered = answers.length;
  const correct = answers.filter((a) => a.isCorrect).length;
  const overallAccuracy = answered ? Math.round((correct / answered) * 1000) / 10 : 0;

  return {
    trend,
    subjects,
    overallAccuracy,
    prediction: predictedBand(attempts.length, answered, attempts.map((a) => a.percentage)),
  };
}