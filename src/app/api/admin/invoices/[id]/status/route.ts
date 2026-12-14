import { NextRequest } from "next/server";
import { z } from "zod";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import {
  cancelInvoice,
  markInvoiceSent,
  serializeInvoiceDetail,
} from "@/lib/invoices/service";

export const runtime = "nodejs";

const statusSchema = z.object({ action: z.enum(["mark_sent", "cancel"]) });

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid invoice id.");

    const body = await req.json().catch(() => null);
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) throw new ApiError(422, "Choose a valid status change.");

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const invoice =
      parsed.data.action === "cancel"
        ? await cancelInvoice(id, user, ip)
        : await markInvoiceSent(id, user, "Invoice marked as sent.", ip);

    await logActivity({
      userId: user.id,
      action: `invoice.${parsed.data.action}`,
      entity: "invoice",
      entityId: invoice.id,
      meta: { number: invoice.number, status: invoice.status },
      ip,
    });

    return json({ ok: true, data: serializeInvoiceDetail(invoice) });
  } catch (err) {
    return handleRouteError(err);
  }
}
