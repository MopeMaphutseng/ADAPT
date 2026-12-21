import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { getProposalProfile, updateProposalProfile } from "@/lib/proposals/service";
import { proposalProfileSchema } from "@/lib/proposals/validation";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    await requireAdminUser(req, "proposals.manage");
    return json({ ok: true, data: await getProposalProfile() });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "proposals.manage");
    assertSameOrigin(req);

    const body = await req.json().catch(() => null);
    const parsed = proposalProfileSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the profile and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const profile = await updateProposalProfile(parsed.data, user.id);
    await logActivity({
      userId: user.id,
      action: "proposal.profile.update",
      entity: "proposal-profile",
      entityId: "default",
      ip,
    });
    return json({ ok: true, data: profile, message: "Proposal profile saved." });
  } catch (err) {
    return handleRouteError(err);
  }
}
