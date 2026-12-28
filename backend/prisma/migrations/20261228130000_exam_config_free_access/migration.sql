-- Per-mode plan access. The Free plan may only start modes with freeAccess = true;
-- Pro ignores the flag entirely. The brief reserves full mock tests for Pro, so the
-- Full Mock is seeded as Pro-only while Quick Run stays in the Free daily allowance.
ALTER TABLE "exam_configs" ADD COLUMN "freeAccess" BOOLEAN NOT NULL DEFAULT true;

UPDATE "exam_configs" SET "freeAccess" = false WHERE "mode" = 'FULL_MOCK';
