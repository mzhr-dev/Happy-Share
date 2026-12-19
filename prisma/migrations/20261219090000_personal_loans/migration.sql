-- CreateTable
CREATE TABLE "LoanPerson" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoanPerson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanEntry" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoanEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LoanPerson_ownerId_idx" ON "LoanPerson"("ownerId");

-- CreateIndex
CREATE INDEX "LoanEntry_personId_date_idx" ON "LoanEntry"("personId", "date");

-- AddForeignKey
ALTER TABLE "LoanPerson" ADD CONSTRAINT "LoanPerson_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanEntry" ADD CONSTRAINT "LoanEntry_personId_fkey" FOREIGN KEY ("personId") REFERENCES "LoanPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same as the other tables: no access through the public Supabase API.
ALTER TABLE "LoanPerson" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LoanEntry" ENABLE ROW LEVEL SECURITY;
