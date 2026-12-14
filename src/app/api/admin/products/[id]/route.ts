import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import { productSchema } from "@/lib/invoices/validation";
import { serializeProduct } from "@/lib/invoices/service";
import { toCents, centsToDecimalString } from "@/lib/invoices/money";
import { Prisma as PrismaNs } from "@prisma/client";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

export async function PUT(req: NextRequest, ctx: Context) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid product id.");

    const body = await req.json().catch(() => null);
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the product and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Product not found.");

    const d = parsed.data;
    const product = await prisma.product.update({
      where: { id },
      data: {
        name: d.name,
        description: d.description || null,
        sku: d.sku || null,
        unitPrice: new PrismaNs.Decimal(centsToDecimalString(toCents(d.unitPrice))),
        category: d.category || null,
        active: d.active,
      },
    });

    await logActivity({
      userId: user.id,
      action: "product.update",
      entity: "product",
      entityId: product.id,
      meta: { name: product.name },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: serializeProduct(product) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: NextRequest, ctx: Context) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid product id.");

    const existing = await prisma.product.findUnique({
      where: { id },
      include: { _count: { select: { invoiceItems: true } } },
    });
    if (!existing) throw new ApiError(404, "Product not found.");
    if (existing._count.invoiceItems > 0) {
      throw new ApiError(
        409,
        "This product is used on invoices. Deactivate it instead of deleting to keep invoice records intact.",
      );
    }

    await prisma.product.delete({ where: { id } });

    await logActivity({
      userId: user.id,
      action: "product.delete",
      entity: "product",
      entityId: id,
      meta: { name: existing.name },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: { deleted: true } });
  } catch (err) {
    return handleRouteError(err);
  }
}
