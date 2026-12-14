import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { json, handleRouteError, requireAdminUser } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { textParam } from "@/lib/query";
import { productSchema } from "@/lib/invoices/validation";
import { serializeProduct } from "@/lib/invoices/service";
import { toCents, centsToDecimalString } from "@/lib/invoices/money";
import { Prisma as PrismaNs } from "@prisma/client";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    await requireAdminUser(req, "invoices.manage");
    const url = new URL(req.url);
    const q = textParam(url.searchParams.get("q"), 100);
    const activeParam = url.searchParams.get("active");
    const where: Prisma.ProductWhereInput = {
      ...(activeParam === "true" ? { active: true } : activeParam === "false" ? { active: false } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
              { category: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const products = await prisma.product.findMany({
      where,
      orderBy: [{ active: "desc" }, { name: "asc" }],
      take: 500,
    });
    return json({ ok: true, data: products.map(serializeProduct) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);

    const body = await req.json().catch(() => null);
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the product and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const d = parsed.data;
    const product = await prisma.product.create({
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
      action: "product.create",
      entity: "product",
      entityId: product.id,
      meta: { name: product.name },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: serializeProduct(product) }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
