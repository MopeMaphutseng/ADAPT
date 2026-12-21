import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser } from "@/lib/api-auth";
import { getProposalStats } from "@/lib/proposals/service";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    await requireAdminUser(req, "proposals.manage");
    return json({ ok: true, data: await getProposalStats() });
  } catch (err) {
    return handleRouteError(err);
  }
}
