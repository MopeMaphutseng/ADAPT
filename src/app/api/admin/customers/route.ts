import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { json, handleRouteError, requireAdminUser } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { textParam } from "@/lib/query";
import { customerSchema } from "@/lib/invoices/validation";
import { serializeCustomer } from "@/lib/invoices/service";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    await requireAdminUser(req, "invoices.manage");
    const url = new URL(req.url);
    const q = textParam(url.searchParams.get("q"), 100);
    const activeParam = url.searchParams.get("active");
    const where: Prisma.CustomerWhereInput = {
      ...(activeParam === "true" ? { active: true } : activeParam === "false" ? { active: false } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { company: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { reference: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const customers = await prisma.customer.findMany({
      where,
      orderBy: [{ active: "desc" }, { name: "asc" }],
      take: 500,
    });
    return json({ ok: true, data: customers.map(serializeCustomer) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);

    const body = await req.json().catch(() => null);
    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the customer and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const d = parsed.data;
    const customer = await prisma.customer.create({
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
      action: "customer.create",
      entity: "customer",
      entityId: customer.id,
      meta: { name: customer.name },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: serializeCustomer(customer) }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
