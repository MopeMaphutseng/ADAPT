-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('DRAFT', 'APPROVED', 'SENT', 'ARCHIVED');

-- CreateTable
CREATE TABLE "ProposalLetter" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'DRAFT',
    "companyName" TEXT NOT NULL,
    "contactName" TEXT,
    "contactRole" TEXT,
    "contactEmail" TEXT NOT NULL,
    "industry" TEXT,
    "companyContext" TEXT,
    "opportunity" TEXT,
    "tone" TEXT NOT NULL,
    "relationship" TEXT NOT NULL,
    "selectedServices" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "serviceSnapshot" JSONB,
    "bespokeScope" TEXT,
    "desiredOutcome" TEXT,
    "callToAction" TEXT,
    "subject" TEXT NOT NULL,
    "greeting" TEXT NOT NULL,
    "opening" TEXT NOT NULL,
    "valueBlock" TEXT NOT NULL,
    "servicesBlock" TEXT NOT NULL,
    "whyUsBlock" TEXT NOT NULL,
    "nextStepsBlock" TEXT NOT NULL,
    "closing" TEXT NOT NULL,
    "fullText" TEXT NOT NULL,
    "senderName" TEXT NOT NULL,
    "senderTitle" TEXT NOT NULL,
    "senderEmail" TEXT,
    "senderPhone" TEXT,
    "senderWebsite" TEXT,
    "logoUrl" TEXT,
    "idempotencyKey" TEXT,
    "createdById" TEXT,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalLetter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProposalEvent" (
    "id" TEXT NOT NULL,
    "letterId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT,
    "meta" JSONB,
    "actorId" TEXT,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProposalEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProposalProfile" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "companyName" TEXT NOT NULL,
    "tagline" TEXT,
    "valueProposition" TEXT NOT NULL,
    "differentiators" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "proofPoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "signatureName" TEXT NOT NULL,
    "signatureTitle" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "logoUrl" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProposalCounter" (
    "id" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalCounter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProposalLetter_number_key" ON "ProposalLetter"("number");

-- CreateIndex
CREATE UNIQUE INDEX "ProposalLetter_idempotencyKey_key" ON "ProposalLetter"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ProposalLetter_status_createdAt_idx" ON "ProposalLetter"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ProposalLetter_companyName_idx" ON "ProposalLetter"("companyName");

-- CreateIndex
CREATE INDEX "ProposalLetter_contactEmail_idx" ON "ProposalLetter"("contactEmail");

-- CreateIndex
CREATE INDEX "ProposalLetter_createdAt_idx" ON "ProposalLetter"("createdAt");

-- CreateIndex
CREATE INDEX "ProposalEvent_letterId_createdAt_idx" ON "ProposalEvent"("letterId", "createdAt");

-- AddForeignKey
ALTER TABLE "ProposalLetter" ADD CONSTRAINT "ProposalLetter_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalLetter" ADD CONSTRAINT "ProposalLetter_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalEvent" ADD CONSTRAINT "ProposalEvent_letterId_fkey" FOREIGN KEY ("letterId") REFERENCES "ProposalLetter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalEvent" ADD CONSTRAINT "ProposalEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalProfile" ADD CONSTRAINT "ProposalProfile_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
