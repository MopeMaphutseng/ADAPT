import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import { customerSchema } from "@/lib/invoices/validation";
import { serializeCustomer } from "@/lib/invoices/service";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

export async function PUT(req: NextRequest, ctx: Context) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid customer id.");

    const body = await req.json().catch(() => null);
    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the customer and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Customer not found.");

    const d = parsed.data;
    const customer = await prisma.customer.update({
      where: { id },
      data: {
        name: d.name,
        company: d.company || null,
        contactPerson: d.contactPerson || null,
        email: d.email || null,
        phone: d.phone || null,
        billingAddress: d.billingAddress || null,
        reference: d.reference || null,
        notes: d.notes || null,
        active: d.active,
      },
    });

    await logActivity({
      userId: user.id,
      action: "customer.update",
      entity: "customer",
      entityId: customer.id,
      meta: { name: customer.name },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: serializeCustomer(customer) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: NextRequest, ctx: Context) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid customer id.");

    const existing = await prisma.customer.findUnique({
      where: { id },
      include: { _count: { select: { invoices: true } } },
    });
    if (!existing) throw new ApiError(404, "Customer not found.");
    if (existing._count.invoices > 0) {
      throw new ApiError(
        409,
        "This customer is linked to invoices. Deactivate them instead of deleting to keep invoice records intact.",
      );
    }

    await prisma.customer.delete({ where: { id } });

    await logActivity({
      userId: user.id,
      action: "customer.delete",
      entity: "customer",
      entityId: id,
      meta: { name: existing.name },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: { deleted: true } });
  } catch (err) {
    return handleRouteError(err);
  }
}
