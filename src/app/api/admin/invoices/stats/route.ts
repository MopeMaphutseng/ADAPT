import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser } from "@/lib/api-auth";
import { getInvoiceStats } from "@/lib/invoices/service";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    await requireAdminUser(req, "invoices.manage");
    const data = await getInvoiceStats();
    return json({ ok: true, data });
  } catch (err) {
    return handleRouteError(err);
  }
}
