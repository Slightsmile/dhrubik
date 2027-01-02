/** Admin API response shapes. */

import type { AttemptSummary, ConfigMode, Option, Role } from "./types";

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export interface AdminStats {
  users: number;
  proUsers: number;
  questions: number;
  activeQuestions: number;
  placeholders: number;
  attempts: number;
  todayAttempts: number;
}

export interface AdminQuestion {
  id: string;
  externalId: string | null;
  subjectId: string;
  subject: string;
  topicId: string;
  topic: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: Option;
  explanation: string;
  isPlaceholder: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AdminQuestionInput = Omit<AdminQuestion, "id" | "subject" | "topic" | "createdAt" | "updatedAt" | "externalId"> & { externalId?: string | null };

export interface AdminSubject {
  id: string;
  name: string;
  questionCount: number;
  topics: { id: string; name: string; questionCount: number }[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  targetBcsBatch: string | null;
  createdAt: string;
  attemptCount: number;
  subscription: { plan: "FREE" | "PRO"; status: "ACTIVE" | "EXPIRED"; expiryDate: string; paymentMethod: string; paymentRef: string } | null;
}

export interface AdminSubscription {
  id: string;
  userId: string;
  userName: string;
  email: string;
  plan: string;
  status: "ACTIVE" | "EXPIRED";
  startDate: string;
  expiryDate: string;
  paymentRef: string;
  paymentMethod: string;
}

export interface AdminResult {
  id: string;
  userId: string;
  userName: string;
  email: string;
  mode: AttemptSummary["mode"];
  startedAt: string;
  submittedAt: string | null;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  score: number;
  percentage: number;
  passed: boolean;
}

export interface ExamConfigRecord {
  id: string;
  mode: ConfigMode;
  questionCount: number;
  durationMinutes: number;
  marksCorrect: number;
  marksWrong: number;
  passPercentage: number;
  freeDailyLimit: number;
  freeAccess: boolean;
  updatedAt: string;
}

export interface AiSettings {
  enabled: boolean;
}

export interface AuditLogEntry {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  target: string;
  targetId: string | null;
  summary: string;
  createdAt: string;
}

export type AuditLogPage = Page<AuditLogEntry>;
