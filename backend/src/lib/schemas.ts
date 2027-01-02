import { z } from "zod";
import { AnswerOption, PaymentMethod } from "@prisma/client";

export const optionSchema = z.enum(AnswerOption);

export const emailSchema = z.email("Enter a valid email address").max(120).toLowerCase();

// bcrypt only uses the first 72 bytes of the input.
export const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(72, "Password must be at most 72 characters");

export const targetBcsBatchSchema = z.string().trim().max(40);

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: emailSchema,
  password: passwordSchema,
  targetBcsBatch: targetBcsBatchSchema.optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, "Reset token is missing").max(256),
  newPassword: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80).optional(),
    targetBcsBatch: targetBcsBatchSchema.nullable().optional(),
    examDate: z.coerce.date("Enter a valid date").nullable().optional(),
  })
  .refine((v) => v.name !== undefined || v.targetBcsBatch !== undefined || v.examDate !== undefined, {
    message: "Provide at least one field to update",
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordSchema,
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Password is required"),
});

export const checkoutSchema = z.object({
  paymentMethod: z.enum(PaymentMethod),
});

// ── Exams ────────────────────────────────────────────────────────────────────

export const CONFIG_MODES = ["FULL_MOCK", "QUICK_RUN"] as const;
export const configModeSchema = z.enum(CONFIG_MODES);
export type ConfigMode = z.infer<typeof configModeSchema>;

export const startExamSchema = z.object({
  mode: configModeSchema,
});

export const attemptIdSchema = z.object({
  attemptId: z.string().min(1, "attemptId is required"),
});

export const saveAnswerSchema = z
  .object({
    questionId: z.string().min(1, "questionId is required"),
    selectedOption: optionSchema.nullable().optional(),
    isMarkedForReview: z.boolean().optional(),
  })
  .refine((v) => v.selectedOption !== undefined || v.isMarkedForReview !== undefined, {
    message: "Provide selectedOption and/or isMarkedForReview",
  });

export type StartExamInput = z.infer<typeof startExamSchema>;
export type SaveAnswerInput = z.infer<typeof saveAnswerSchema>;

// ── Mistake Vault & AI ───────────────────────────────────────────────────────

export const vaultStatusSchema = z.object({
  status: z.enum(["ACTIVE", "MASTERED"]).optional(),
});

export const vaultListQuerySchema = z.object({
  status: z.enum(["ACTIVE", "MASTERED"]).optional(),
  // The "due today" queue: ACTIVE items whose dueAt has passed. A 2-value
  // string enum — z.coerce.boolean() would treat "false" as truthy.
  due: z.enum(["1", "true"]).optional(),
  // Optional: when omitted the whole list is returned (existing behaviour).
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

export const vaultRetrySchema = z.object({
  count: z.number().int().min(1).max(50).default(20),
});

// ── Push notifications ───────────────────────────────────────────────────────

// The browser's PushSubscription, serialised. `keys` are the per-device secrets
// the push service needs to encrypt messages for this device.
export const pushSubscribeSchema = z.object({
  endpoint: z.url("endpoint must be a valid URL").max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(128),
  }),
});

export const endpointQuerySchema = z.object({
  endpoint: z.url().max(2048),
});

export const explainSchema = z.object({
  questionId: z.string().min(1, "questionId is required"),
  selectedOption: optionSchema.nullable().optional(),
  language: z.enum(["en", "bn"]).default("en"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
