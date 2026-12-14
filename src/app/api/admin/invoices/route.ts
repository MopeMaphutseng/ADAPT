import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { json, handleRouteError, requireAdminUser } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { enumParam, textParam } from "@/lib/query";
import { invoiceInputSchema } from "@/lib/invoices/validation";
import {
  createInvoice,
  serializeInvoiceDetail,
  serializeInvoiceRow,
} from "@/lib/invoices/service";

export const runtime = "nodejs";

const TABS = ["ALL", "DRAFT", "SENT", "PARTIALLY_PAID", "PAID", "OVERDUE", "CANCELLED"] as const;

function parseDay(value: string | null, endOfDay = false): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  return new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
}

export async function GET(req: NextRequest) {
  try {
    await requireAdminUser(req, "invoices.manage");
    const url = new URL(req.url);
    const tab = enumParam(url.searchParams.get("status"), TABS) ?? "ALL";
    const q = textParam(url.searchParams.get("q"), 100);
    const from = parseDay(url.searchParams.get("from"));
    const to = parseDay(url.searchParams.get("to"), true);
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 25));

    const statusFilter: Prisma.InvoiceWhereInput | undefined =
      tab === "DRAFT"
        ? { status: "DRAFT" }
        : tab === "PAID"
          ? { status: "PAID" }
          : tab === "CANCELLED"
            ? { status: "CANCELLED" }
            : tab === "SENT" || tab === "OVERDUE" || tab === "PARTIALLY_PAID"
              ? { status: { in: ["SENT", "PARTIALLY_PAID"] } }
              : undefined;

    const where: Prisma.InvoiceWhereInput = {
      ...(statusFilter ?? {}),
      ...(from || to
        ? { issueDate: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
        : {}),
      ...(q
        ? {
            OR: [
              { number: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { customerCompany: { contains: q, mode: "insensitive" } },
              { customerRef: { contains: q, mode: "insensitive" } },
              { poNumber: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
      take: 2000,
      select: {
        id: true,
        number: true,
        status: true,
        currency: true,
        issueDate: true,
        dueDate: true,
        customerName: true,
        customerCompany: true,
        total: true,
        amountPaid: true,
        createdAt: true,
      },
    });

    let rows = invoices.map(serializeInvoiceRow);
    if (tab === "SENT") {
      rows = rows.filter(
        (r) => r.effectiveStatus === "SENT" || r.effectiveStatus === "PARTIALLY_PAID",
      );
    } else if (tab === "OVERDUE") {
      rows = rows.filter((r) => r.effectiveStatus === "OVERDUE");
    } else if (tab === "PARTIALLY_PAID") {
      rows = rows.filter((r) => r.effectiveStatus === "PARTIALLY_PAID");
    }

    const total = rows.length;
    const start = (page - 1) * pageSize;

    return json({
      ok: true,
      data: {
        rows: rows.slice(start, start + pageSize),
        total,
        page,
        pageSize,
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);

    const body = await req.json().catch(() => null);
    const parsed = invoiceInputSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the invoice and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const invoice = await createInvoice(
      parsed.data,
      user,
      req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    );

    await logActivity({
      userId: user.id,
      action: "invoice.create",
      entity: "invoice",
      entityId: invoice.id,
      meta: { number: invoice.number, total: String(invoice.total), currency: invoice.currency },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: serializeInvoiceDetail(invoice) }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
