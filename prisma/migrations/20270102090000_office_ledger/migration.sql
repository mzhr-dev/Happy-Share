-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "commissionPercent" DOUBLE PRECISION,
ADD COLUMN     "job" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "ownMoney" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "staffPercent" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "RecurringBill" ADD COLUMN     "ownMoney" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "staffPercent" DOUBLE PRECISION,
ADD COLUMN     "staffShares" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE "StaffShare" (
    "id" TEXT NOT NULL,
    "expenseId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "StaffShare_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Income" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "memberId" TEXT,
    "percent" DOUBLE PRECISION,
    "commission" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Income_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StaffShare_expenseId_idx" ON "StaffShare"("expenseId");

-- CreateIndex
CREATE INDEX "StaffShare_memberId_idx" ON "StaffShare"("memberId");

-- CreateIndex
CREATE INDEX "Income_groupId_date_idx" ON "Income"("groupId", "date");

-- CreateIndex
CREATE INDEX "Income_memberId_idx" ON "Income"("memberId");

-- AddForeignKey
ALTER TABLE "StaffShare" ADD CONSTRAINT "StaffShare_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffShare" ADD CONSTRAINT "StaffShare_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Income" ADD CONSTRAINT "Income_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Income" ADD CONSTRAINT "Income_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Same as the other tables: no access through the public Supabase API.
ALTER TABLE "StaffShare" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Income" ENABLE ROW LEVEL SECURITY;
