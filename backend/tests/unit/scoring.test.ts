import type { AnswerOption } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { buildBreakdown, computeScore, VAULT_MARKING } from "../../src/lib/scoring";

const EXAM = { marksCorrect: 1, marksWrong: -0.5, passPercentage: 40 };

/** "A" = correct, "B" = wrong, "_" = unanswered; the key is always A. */
const answers = (pattern: string) =>
  pattern.split("").map((c) => ({ selected: (c === "_" ? null : c) as AnswerOption | null, correct: "A" as AnswerOption }));

describe("computeScore", () => {
  it("awards +1 for each correct answer", () => {
    const r = computeScore(answers("AAAAAAAAAA"), EXAM);
    expect(r.correctCount).toBe(10);
    expect(r.score).toBe(10);
    expect(r.percentage).toBe(100);
    expect(r.passed).toBe(true);
  });

  it("applies −0.5 for each wrong answer", () => {
    const r = computeScore(answers("BBBB"), EXAM);
    expect(r.incorrectCount).toBe(4);
    expect(r.score).toBe(-2);
    expect(r.passed).toBe(false);
  });

  it("gives 0 for unanswered questions", () => {
    const r = computeScore(answers("________"), EXAM);
    expect(r.unansweredCount).toBe(8);
    expect(r.score).toBe(0);
    expect(r.percentage).toBe(0);
  });

  it("mixes +1 / −0.5 / 0 (10 right, 5 wrong, 35 skipped = 7.5 of 50)", () => {
    const r = computeScore(answers("A".repeat(10) + "B".repeat(5) + "_".repeat(35)), EXAM);
    expect(r).toMatchObject({ totalQuestions: 50, correctCount: 10, incorrectCount: 5, unansweredCount: 35, score: 7.5, percentage: 15, passed: false });
  });

  it("treats 40% as a pass and 39.x% as a fail", () => {
    const at40 = computeScore(answers("A".repeat(4) + "_".repeat(6)), EXAM);
    expect(at40.percentage).toBe(40);
    expect(at40.passed).toBe(true);
    const below = computeScore(answers("A".repeat(7) + "B".repeat(1) + "_".repeat(11)), EXAM); // 6.5 / 20 = 32.5%
    expect(below.passed).toBe(false);
  });

  it("rounds to two decimals and never divides by zero", () => {
    const r = computeScore([], EXAM);
    expect(r).toMatchObject({ score: 0, percentage: 0, passed: false });
    const odd = computeScore(answers("A".repeat(2) + "B"), { marksCorrect: 1, marksWrong: -0.5, passPercentage: 40 });
    expect(odd.score).toBe(1.5);
  });

  it("honours a custom marking scheme from ExamConfig", () => {
    const r = computeScore(answers("AAAB"), { marksCorrect: 2, marksWrong: -0.25, passPercentage: 50 });
    expect(r.score).toBe(5.75);
    expect(r.percentage).toBe(71.88); // 5.75 / 8
  });

  it("vault marking never goes negative", () => {
    const r = computeScore(answers("BBB"), VAULT_MARKING);
    expect(r.score).toBe(0);
    expect(r.incorrectCount).toBe(3);
  });
});

describe("buildBreakdown", () => {
  const rows = [
    { selected: "A" as const, correct: "A" as const, subjectId: "s1", subject: "Bangla", topicId: "t1", topic: "Grammar" },
    { selected: "B" as const, correct: "A" as const, subjectId: "s1", subject: "Bangla", topicId: "t1", topic: "Grammar" },
    { selected: null, correct: "A" as const, subjectId: "s1", subject: "Bangla", topicId: "t2", topic: "Literature" },
    { selected: "A" as const, correct: "A" as const, subjectId: "s2", subject: "Maths", topicId: "t3", topic: "Algebra" },
  ];

  it("groups by subject with accuracy = correct ÷ answered", () => {
    const { subjects } = buildBreakdown(rows, EXAM);
    const bangla = subjects.find((s) => s.name === "Bangla");
    const maths = subjects.find((s) => s.name === "Maths");
    expect(bangla).toMatchObject({ total: 3, correct: 1, incorrect: 1, unanswered: 1, accuracy: 50, score: 0.5 });
    expect(maths).toMatchObject({ total: 1, correct: 1, accuracy: 100, score: 1 });
  });

  it("groups by topic and carries the parent subject", () => {
    const { topics } = buildBreakdown(rows, EXAM);
    const literature = topics.find((t) => t.name === "Literature");
    expect(literature).toMatchObject({ subject: "Bangla", subjectId: "s1", total: 1, unanswered: 1, accuracy: 0 });
  });

  it("orders rows by number of questions, then name", () => {
    const { subjects } = buildBreakdown(rows, EXAM);
    expect(subjects.map((s) => s.name)).toEqual(["Bangla", "Maths"]);
  });

  it("totals always add up to the number of answers", () => {
    const { subjects, topics } = buildBreakdown(rows, EXAM);
    const sum = (xs: { total: number }[]) => xs.reduce((n, x) => n + x.total, 0);
    expect(sum(subjects)).toBe(4);
    expect(sum(topics)).toBe(4);
  });
});
