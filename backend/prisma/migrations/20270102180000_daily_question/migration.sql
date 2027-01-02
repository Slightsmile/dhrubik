-- CreateTable
CREATE TABLE "daily_question_answers" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "questionId" TEXT NOT NULL,
    "selectedOption" "AnswerOption" NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_question_answers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "daily_question_answers_userId_day_key" ON "daily_question_answers"("userId", "day");

-- CreateIndex
CREATE INDEX "daily_question_answers_userId_createdAt_idx" ON "daily_question_answers"("userId", "createdAt");
