import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import { serializeProposalDetail, setProposalStatus } from "@/lib/proposals/service";
import { proposalStatusSchema } from "@/lib/proposals/validation";

export const runtime = "nodejs";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAdminUser(req, "proposals.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid proposal id.");

    const body = await req.json().catch(() => null);
    const parsed = proposalStatusSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Invalid action.", issues: parsed.error.issues },
        422,
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const updated = await setProposalStatus(id, parsed.data.action, user.id, ip);
    await logActivity({
      userId: user.id,
      action: `proposal.${parsed.data.action}`,
      entity: "proposal",
      entityId: id,
      meta: { number: updated.number },
      ip,
    });
    return json({ ok: true, data: serializeProposalDetail(updated) });
  } catch (err) {
    return handleRouteError(err);
  }
}
