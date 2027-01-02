import { z } from "zod";
import { AnswerOption } from "@prisma/client";
import { CONFIG_MODES, optionSchema } from "./schemas";
import { pageSchema, pageSizeSchema } from "./pagination";

// ── Admin: shared ─────────────────────────────────────────────────────────────

export const idParamSchema = z.object({ id: z.string().min(1, "id is required") });

export const listQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  page: pageSchema,
  pageSize: pageSizeSchema,
});

// ── Admin: questions ──────────────────────────────────────────────────────────

export const questionFields = {
  subjectId: z.string().min(1, "Choose a subject"),
  topicId: z.string().min(1, "Choose a topic"),
  question: z.string().trim().min(3, "Question is too short").max(2000),
  optionA: z.string().trim().min(1, "Option A is required").max(500),
  optionB: z.string().trim().min(1, "Option B is required").max(500),
  optionC: z.string().trim().min(1, "Option C is required").max(500),
  optionD: z.string().trim().min(1, "Option D is required").max(500),
  correctAnswer: optionSchema,
  explanation: z.string().trim().min(1, "Explanation is required").max(2000),
  isPlaceholder: z.boolean().default(false),
  isActive: z.boolean().default(true),
};

export const adminCreateQuestionSchema = z.object({
  externalId: z.string().trim().max(40).nullable().optional(),
  ...questionFields,
});

export const adminUpdateQuestionSchema = adminCreateQuestionSchema.partial().refine((v) => Object.values(v).some((x) => x !== undefined), {
  message: "Provide at least one field to update",
});

export const adminQuestionQuerySchema = listQuerySchema.extend({
  subjectId: z.string().optional(),
  topicId: z.string().optional(),
  isPlaceholder: z.enum(["true", "false"]).optional(),
  isActive: z.enum(["true", "false"]).optional(),
});

export type AdminCreateQuestion = z.infer<typeof adminCreateQuestionSchema>;
export type AdminUpdateQuestion = z.infer<typeof adminUpdateQuestionSchema>;
export type AdminQuestionQuery = z.infer<typeof adminQuestionQuerySchema>;

// ── Admin: subjects & topics ──────────────────────────────────────────────────

export const adminBulkImportSchema = z.object({
  format: z.enum(["csv", "json"]).default("csv"),
  data: z.string().min(1, "Paste a CSV or JSON file first").max(2_000_000, "File is too large (2 MB max)"),
});

export const adminSubjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
});

export const adminTopicSchema = z.object({
  subjectId: z.string().min(1, "Choose a subject"),
  name: z.string().trim().min(1, "Name is required").max(120),
});

// ── Admin: exam config ────────────────────────────────────────────────────────

export const adminExamConfigSchema = z.object({
  questionCount: z.number().int().min(1).max(500),
  durationMinutes: z.number().int().min(1).max(600),
  marksCorrect: z.number().min(0).max(100),
  marksWrong: z.number().min(-100).max(0, "Wrong-answer marks cannot be positive"),
  passPercentage: z.number().min(0).max(100),
  freeDailyLimit: z.number().int().min(0).max(100),
  freeAccess: z.boolean(),
});

export const adminModeParamSchema = z.object({ mode: z.enum(CONFIG_MODES) });

export type AdminExamConfig = z.infer<typeof adminExamConfigSchema>;

// ── Admin: AI kill switch ────────────────────────────────────────────────────

export const adminAiSettingsSchema = z.object({
  enabled: z.boolean(),
});

export type AdminAiSettings = z.infer<typeof adminAiSettingsSchema>;

// ── Admin: audit log query ───────────────────────────────────────────────────

export const adminAuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  target: z.enum(["question", "subject", "topic", "exam-config", "ai-settings"]).optional(),
});
