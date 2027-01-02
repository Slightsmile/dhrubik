-- CreateTable
CREATE TABLE "app_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "ai_daily_usage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_daily_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_explanation_cache" (
    "id" TEXT NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "selectedOption" "AnswerOption",
    "language" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_explanation_cache_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_daily_usage_userId_day_key" ON "ai_daily_usage"("userId", "day");

-- CreateIndex
CREATE INDEX "ai_daily_usage_day_idx" ON "ai_daily_usage"("day");

-- CreateIndex
CREATE UNIQUE INDEX "ai_explanation_cache_cacheKey_key" ON "ai_explanation_cache"("cacheKey");

-- CreateIndex
CREATE INDEX "ai_explanation_cache_questionId_idx" ON "ai_explanation_cache"("questionId");

-- CreateIndex
CREATE INDEX "ai_explanation_cache_updatedAt_idx" ON "ai_explanation_cache"("updatedAt");
