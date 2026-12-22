ALTER TABLE "ProposalLetter" ADD COLUMN "sourceLetter" TEXT;
ALTER TABLE "ProposalLetter" ADD COLUMN "theme" TEXT NOT NULL DEFAULT 'adapt';
ALTER TABLE "ProposalProfile" ADD COLUMN "theme" TEXT NOT NULL DEFAULT 'adapt';
