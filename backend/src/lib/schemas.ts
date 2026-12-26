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

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80).optional(),
    targetBcsBatch: targetBcsBatchSchema.nullable().optional(),
  })
  .refine((v) => v.name !== undefined || v.targetBcsBatch !== undefined, {
    message: "Provide at least one field to update",
  });

export const checkoutSchema = z.object({
  paymentMethod: z.enum(PaymentMethod),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
