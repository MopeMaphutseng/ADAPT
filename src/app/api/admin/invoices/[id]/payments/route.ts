import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import { paymentSchema } from "@/lib/invoices/validation";
import { recordPayment, serializeInvoiceDetail } from "@/lib/invoices/service";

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

    const body = await req.json().catch(() => null);
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the payment and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const invoice = await recordPayment(id, parsed.data, user, ip);

    await logActivity({
      userId: user.id,
      action: "invoice.payment",
      entity: "invoice",
      entityId: invoice.id,
      meta: { number: invoice.number, amount: parsed.data.amount },
      ip,
    });

    return json({ ok: true, data: serializeInvoiceDetail(invoice) }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
