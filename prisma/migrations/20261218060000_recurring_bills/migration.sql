-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "recurringBillId" TEXT;

-- CreateTable
CREATE TABLE "RecurringBill" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'general',
    "splitType" TEXT NOT NULL DEFAULT 'equal',
    "frequency" TEXT NOT NULL,
    "dayOfMonth" INTEGER,
    "nextDate" TIMESTAMP(3) NOT NULL,
    "payers" JSONB NOT NULL,
    "splits" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringBill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecurringBill_groupId_active_nextDate_idx" ON "RecurringBill"("groupId", "active", "nextDate");

-- CreateIndex
CREATE UNIQUE INDEX "Expense_recurringBillId_date_key" ON "Expense"("recurringBillId", "date");

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_recurringBillId_fkey" FOREIGN KEY ("recurringBillId") REFERENCES "RecurringBill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringBill" ADD CONSTRAINT "RecurringBill_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Same as the other tables: no access through the public Supabase API.
ALTER TABLE "RecurringBill" ENABLE ROW LEVEL SECURITY;
