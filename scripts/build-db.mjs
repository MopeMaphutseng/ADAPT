import { spawnSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const role = process.env.SITE_ROLE ?? "public";
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.log(`[build] skipping migrate deploy for ${role} project (no DATABASE_URL)`);
} else {
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  const result = spawnSync(npx, ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
  });
  if (result.error || result.status !== 0) {
    console.warn(
      "[build] migrate deploy did not complete; continuing",
      result.error ?? `exit ${result.status ?? "unknown"}`,
    );
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl, max: 1 });
  const prisma = new PrismaClient({ adapter });
  try {
    await prisma.$executeRawUnsafe(`ALTER TABLE "ProposalLetter" ADD COLUMN IF NOT EXISTS "sourceLetter" TEXT`);
    await prisma.$executeRawUnsafe(`ALTER TABLE "ProposalLetter" ADD COLUMN IF NOT EXISTS "theme" TEXT NOT NULL DEFAULT 'adapt'`);
    await prisma.$executeRawUnsafe(`ALTER TABLE "ProposalProfile" ADD COLUMN IF NOT EXISTS "theme" TEXT NOT NULL DEFAULT 'adapt'`);
    console.log("[build] proposal columns verified");
  } catch (err) {
    console.warn("[build] could not verify proposal columns", err);
  } finally {
    await prisma.$disconnect();
  }
}
