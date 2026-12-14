import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import { invoiceInputSchema } from "@/lib/invoices/validation";
import {
  deleteInvoiceDraft,
  invoiceDetailInclude,
  serializeInvoiceDetail,
  updateInvoiceDraft,
} from "@/lib/invoices/service";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, ctx: Context) {
  try {
    await requireAdminUser(req, "invoices.manage");
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid invoice id.");
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: invoiceDetailInclude,
    });
    if (!invoice) throw new ApiError(404, "Invoice not found.");
    return json({ ok: true, data: serializeInvoiceDetail(invoice) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: NextRequest, ctx: Context) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid invoice id.");

    const body = await req.json().catch(() => null);
    const parsed = invoiceInputSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the invoice and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const invoice = await updateInvoiceDraft(id, parsed.data, user, ip);

    await logActivity({
      userId: user.id,
      action: "invoice.update",
      entity: "invoice",
      entityId: invoice.id,
      meta: { number: invoice.number, total: String(invoice.total), currency: invoice.currency },
      ip,
    });

    return json({ ok: true, data: serializeInvoiceDetail(invoice) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: NextRequest, ctx: Context) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid invoice id.");

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const { number } = await deleteInvoiceDraft(id);

    await logActivity({
      userId: user.id,
      action: "invoice.delete",
      entity: "invoice",
      entityId: id,
      meta: { number },
      ip,
    });

    return json({ ok: true, data: { deleted: true } });
  } catch (err) {
    return handleRouteError(err);
  }
}
