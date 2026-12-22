import { NextRequest, NextResponse } from "next/server";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { idParam } from "@/lib/validation";
import { getProposal, serializeProposalDetail } from "@/lib/proposals/service";
import { resolveInvoiceLogo } from "@/lib/invoices/logo";
import { renderProposalPdf } from "@/lib/proposals/pdf-render";

export const runtime = "nodejs";

function pdfName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "Proposal";
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdminUser(req, "proposals.manage");
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid proposal id.");

    const letter = await getProposal(id);
    if (!letter) throw new ApiError(404, "Proposal not found.");
    const detail = serializeProposalDetail(letter);
    const buffer = await renderProposalPdf(
      detail,
      await resolveInvoiceLogo(detail.logoUrl),
    );

    const download = new URL(req.url).searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="Proposal-${pdfName(detail.number)}.pdf"`,
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof ApiError) return handleRouteError(err);
    console.error("[proposal-pdf]", err);
    const detail = err instanceof Error ? err.message.slice(0, 240) : "Unknown error";
    return json({ ok: false, error: `PDF generation failed: ${detail}` }, 500);
  }
}
