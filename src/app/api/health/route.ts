import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { verifySmtpConnection } from "@/lib/mail";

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

  const smtpConfigured = Boolean(getEnv("SMTP_HOST"));
  const smtpConnected = smtpConfigured ? await verifySmtpConnection() : false;

  return NextResponse.json(
    {
      ok: database && invoiceMigrated && smtpConnected,
      database,
      invoiceMigrated,
      smtpConfigured,
      smtpConnected,
      siteRole: getEnv("SITE_ROLE", "public"),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
