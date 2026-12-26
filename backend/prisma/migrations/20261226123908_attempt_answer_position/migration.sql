-- AlterTable
ALTER TABLE "attempt_answers" ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "attempt_answers_attemptId_position_idx" ON "attempt_answers"("attemptId", "position");
