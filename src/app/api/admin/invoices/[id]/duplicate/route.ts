import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import { duplicateInvoice, serializeInvoiceDetail } from "@/lib/invoices/service";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid invoice id.");

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const copy = await duplicateInvoice(id, user, ip);

    await logActivity({
      userId: user.id,
      action: "invoice.duplicate",
      entity: "invoice",
      entityId: copy.id,
      meta: { number: copy.number, sourceId: id },
      ip,
    });

    return json({ ok: true, data: serializeInvoiceDetail(copy) }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
