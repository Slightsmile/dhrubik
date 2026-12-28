import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { validate, validated } from "../middleware/validate";

const router = Router();

const idSchema = z.object({ id: z.string().min(1, "id is required") });

/**
 * Public, read-only question-bank structure. Used for labels in results and
 * analytics. No question content (and therefore no answer keys) is exposed.
 */
router.get("/subjects", async (_req, res) => {
  const [subjects, activeQuestions] = await Promise.all([
    prisma.subject.findMany({ orderBy: { name: "asc" }, include: { topics: { orderBy: { name: "asc" } } } }),
    // Only active questions are used in exams, and sample placeholders are reported separately.
    prisma.question.findMany({ where: { isActive: true }, select: { subjectId: true, isPlaceholder: true } }),
  ]);
  const counts = new Map<string, { total: number; official: number; sample: number }>();
  for (const q of activeQuestions) {
    const entry = counts.get(q.subjectId) ?? { total: 0, official: 0, sample: 0 };
    entry.total += 1;
    if (q.isPlaceholder) entry.sample += 1;
    else entry.official += 1;
    counts.set(q.subjectId, entry);
  }
  res.json({
    subjects: subjects.map((s) => {
      const c = counts.get(s.id) ?? { total: 0, official: 0, sample: 0 };
      return {
        id: s.id,
        name: s.name,
        questionCount: c.total,
        officialCount: c.official,
        sampleCount: c.sample,
        topics: s.topics.map((t) => ({ id: t.id, name: t.name })),
      };
    }),
  });
});

router.get("/subjects/:id/topics", validate({ params: idSchema }), async (_req, res) => {
  const { params } = validated<unknown, { id: string }>(res);
  const subject = await prisma.subject.findUnique({
    where: { id: params.id },
    include: { topics: { include: { _count: { select: { questions: true } } }, orderBy: { name: "asc" } } },
  });
  if (!subject) {
    res.status(404).json({ error: "Subject not found" });
    return;
  }
  res.json({
    subject: { id: subject.id, name: subject.name },
    topics: subject.topics.map((t) => ({ id: t.id, name: t.name, questionCount: t._count.questions })),
  });
});

export default router;
