import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import {
  deleteProposalDraft,
  getProposal,
  serializeProposalDetail,
  updateProposalDraft,
} from "@/lib/proposals/service";
import { proposalUpdateSchema } from "@/lib/proposals/validation";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    await requireAdminUser(req, "proposals.manage");
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid proposal id.");
    const letter = await getProposal(id);
    if (!letter) throw new ApiError(404, "Proposal not found.");
    return json({ ok: true, data: serializeProposalDetail(letter) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAdminUser(req, "proposals.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid proposal id.");

    const body = await req.json().catch(() => null);
    const parsed = proposalUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the letter and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const updated = await updateProposalDraft(id, parsed.data, user.id, ip);
    await logActivity({
      userId: user.id,
      action: "proposal.update",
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

export async function DELETE(req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAdminUser(req, "proposals.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid proposal id.");
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    await deleteProposalDraft(id, user.id, ip);
    return json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
