-- AlterTable
ALTER TABLE "mistake_vault" ADD COLUMN     "dueAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "stage" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "mistake_vault_userId_status_dueAt_idx" ON "mistake_vault"("userId", "status", "dueAt");
