import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import { deletePayment, serializeInvoiceDetail } from "@/lib/invoices/service";

export const runtime = "nodejs";

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string; paymentId: string }> },
) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);
    const { id, paymentId } = await ctx.params;
    if (!idParam.safeParse(id).success || !idParam.safeParse(paymentId).success) {
      throw new ApiError(400, "Invalid invoice or payment id.");
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const invoice = await deletePayment(id, paymentId, user, ip);

    await logActivity({
      userId: user.id,
      action: "invoice.payment.delete",
      entity: "invoice",
      entityId: invoice.id,
      meta: { number: invoice.number, paymentId },
      ip,
    });

    return json({ ok: true, data: serializeInvoiceDetail(invoice) });
  } catch (err) {
    return handleRouteError(err);
  }
}
