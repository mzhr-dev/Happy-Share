-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "fromFund" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "RecurringBill" ADD COLUMN     "fromFund" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "FundEntry" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FundEntry_groupId_date_idx" ON "FundEntry"("groupId", "date");

-- CreateIndex
CREATE INDEX "FundEntry_memberId_idx" ON "FundEntry"("memberId");

-- AddForeignKey
ALTER TABLE "FundEntry" ADD CONSTRAINT "FundEntry_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundEntry" ADD CONSTRAINT "FundEntry_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Same as the other tables: no access through the public Supabase API.
ALTER TABLE "FundEntry" ENABLE ROW LEVEL SECURITY;
