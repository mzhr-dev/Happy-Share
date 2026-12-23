-- First-time welcome tour and "Getting started" checklist.
ALTER TABLE "User" ADD COLUMN "tourDoneAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "startHiddenAt" TIMESTAMP(3);

-- People who already use Paynest skip both.
UPDATE "User" SET "tourDoneAt" = CURRENT_TIMESTAMP, "startHiddenAt" = CURRENT_TIMESTAMP;
