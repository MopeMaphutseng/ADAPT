import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { json, handleRouteError, requireAdminUser } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { enumParam, textParam } from "@/lib/query";
import { createProposal, serializeProposalRow } from "@/lib/proposals/service";
import {
  proposalInputSchema,
  validateServiceSelection,
} from "@/lib/proposals/validation";
import { getProposalTemplate } from "@/lib/proposals/templates";

export const runtime = "nodejs";

const STATUSES = ["ALL", "DRAFT", "APPROVED", "SENT", "ARCHIVED"] as const;

export async function GET(req: NextRequest) {
  try {
    await requireAdminUser(req, "proposals.manage");
    const url = new URL(req.url);
    const status = enumParam(url.searchParams.get("status"), STATUSES) ?? "ALL";
    const q = textParam(url.searchParams.get("q"), 120);
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 25));

    const rows = await prisma.proposalLetter.findMany({
      where: {
        ...(status === "ALL" ? {} : { status }),
        ...(q
          ? {
              OR: [
                { number: { contains: q, mode: "insensitive" } },
                { companyName: { contains: q, mode: "insensitive" } },
                { contactName: { contains: q, mode: "insensitive" } },
                { contactEmail: { contains: q, mode: "insensitive" } },
                { subject: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        number: true,
        status: true,
        companyName: true,
        contactName: true,
        contactEmail: true,
        subject: true,
        createdAt: true,
        updatedAt: true,
        sentAt: true,
      },
      take: 2000,
    });

    const all = rows.map(serializeProposalRow);
    const start = (page - 1) * pageSize;
    return json({
      ok: true,
      data: { rows: all.slice(start, start + pageSize), total: all.length, page, pageSize },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "proposals.manage");
    assertSameOrigin(req);

    const body = await req.json().catch(() => null);
    const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const template = typeof raw.templateId === "string" ? getProposalTemplate(raw.templateId) : undefined;
    const merged = template
      ? {
          tone: template.tone,
          relationship: template.relationship,
          theme: template.theme,
          selectedServiceIds: [...template.recommendedServiceIds],
          ...raw,
        }
      : raw;
    const parsed = proposalInputSchema.safeParse(merged);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the proposal brief and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const invalid = validateServiceSelection(parsed.data.selectedServiceIds);
    if (invalid) return json({ ok: false, error: invalid }, 422);

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const letter = await createProposal(parsed.data, user.id, ip);

    await logActivity({
      userId: user.id,
      action: "proposal.create",
      entity: "proposal",
      entityId: letter.id,
      meta: { number: letter.number, company: letter.companyName },
      ip,
    });

    return json({ ok: true, data: { id: letter.id, number: letter.number } }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
