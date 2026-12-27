-- Optional exam date on the profile, and the time the student actually started
-- the clock (after the pre-exam instructions screen).
ALTER TABLE "users" ADD COLUMN "examDate" TIMESTAMP(3);
ALTER TABLE "exam_attempts" ADD COLUMN "begunAt" TIMESTAMP(3);
