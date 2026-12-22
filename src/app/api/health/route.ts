import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { verifySmtpConnection } from "@/lib/mail";
import { getProviderConfigs } from "@/lib/ai/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let database = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = true;
  } catch {
    database = false;
  }

  let invoiceMigrated = false;
  try {
    await prisma.invoiceBusinessProfile.count();
    invoiceMigrated = true;
  } catch {
    invoiceMigrated = false;
  }

  let proposalMigrated = false;
  try {
    await prisma.$queryRaw`SELECT "theme", "sourceLetter" FROM "ProposalLetter" LIMIT 1`;
    await prisma.$queryRaw`SELECT "theme" FROM "ProposalProfile" LIMIT 1`;
    proposalMigrated = true;
  } catch {
    proposalMigrated = false;
  }

  const smtpConfigured = Boolean(getEnv("SMTP_HOST"));
  const smtpFromConfigured = Boolean(getEnv("SMTP_FROM"));
  const smtpConnected = smtpConfigured ? await verifySmtpConnection() : false;
  const openaiConfigured = getProviderConfigs().some((c) => c.name === "openai");

  return NextResponse.json(
    {
      ok: database && invoiceMigrated && proposalMigrated && smtpConnected,
      database,
      invoiceMigrated,
      proposalMigrated,
      smtpConfigured,
      smtpFromConfigured,
      smtpConnected,
      openaiConfigured,
      siteRole: getEnv("SITE_ROLE", "public"),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
