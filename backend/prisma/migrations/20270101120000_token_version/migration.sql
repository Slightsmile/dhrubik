-- Bumpable session version: every JWT carries the value it was signed with,
-- and requireAuth rejects tokens whose value no longer matches the user.
ALTER TABLE "users" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
