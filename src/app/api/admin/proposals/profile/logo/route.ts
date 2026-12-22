import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { processImageUpload, storeProcessedImage } from "@/lib/upload";
import { getProposalProfile, updateProposalProfile } from "@/lib/proposals/service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "proposals.manage");
    assertSameOrigin(req);

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "No image file provided.");

    const processed = await processImageUpload(file);
    const stored = await storeProcessedImage(processed);
    const current = await getProposalProfile();
    const profile = await updateProposalProfile(
      { ...current, logoUrl: stored.url },
      user.id,
    );

    await logActivity({
      userId: user.id,
      action: "proposal.profile.logo",
      entity: "proposalProfile",
      entityId: "default",
      meta: { url: stored.url },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: profile });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "proposals.manage");
    assertSameOrigin(req);

    const current = await getProposalProfile();
    const profile = await updateProposalProfile({ ...current, logoUrl: "" }, user.id);

    await logActivity({
      userId: user.id,
      action: "proposal.profile.logo.remove",
      entity: "proposalProfile",
      entityId: "default",
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: profile });
  } catch (err) {
    return handleRouteError(err);
  }
}
