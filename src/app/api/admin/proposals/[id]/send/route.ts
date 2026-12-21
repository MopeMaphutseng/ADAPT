import { NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import { getEnv } from "@/lib/env";
import { sendNotificationMail } from "@/lib/mail";
import {
  getProposal,
  markProposalSent,
  serializeProposalDetail,
} from "@/lib/proposals/service";
import { composeProposalEmail } from "@/lib/proposals/email";
import { resolveInvoiceLogo } from "@/lib/invoices/logo";
import { ProposalDocument } from "@/lib/proposals/pdf";
import { sendProposalSchema } from "@/lib/proposals/validation";

export const runtime = "nodejs";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAdminUser(req, "proposals.manage");
    assertSameOrigin(req);
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid proposal id.");

    const body = await req.json().catch(() => null);
    const parsed = sendProposalSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the email and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const letter = await getProposal(id);
    if (!letter) throw new ApiError(404, "Proposal not found.");
    if (letter.status !== "APPROVED") {
      throw new ApiError(409, "Approve the proposal before sending it.");
    }

    if (!getEnv("SMTP_HOST")) {
      throw new ApiError(
        503,
        "Email delivery is not configured. Add SMTP settings on the server, or download the PDF and send it manually.",
      );
    }

    const detail = serializeProposalDetail(letter);
    const pdf = await renderToBuffer(
      ProposalDocument({
        detail,
        logoUrl: (await resolveInvoiceLogo(detail.logoUrl)) ?? undefined,
      }),
    );
    const email = composeProposalEmail(detail, parsed.data.message);

    const sent = await sendNotificationMail({
      to: parsed.data.to,
      subject: parsed.data.subject,
      text: email.text,
      html: email.html,
      attachments: [
        {
          filename: `Proposal-${detail.number.replace(/[^a-zA-Z0-9._-]+/g, "-")}.pdf`,
          content: pdf,
          contentType: "application/pdf",
        },
      ],
    });

    if (!sent) {
      throw new ApiError(
        502,
        "The email could not be sent. Check the SMTP configuration and try again, or download the PDF and send it manually.",
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined;
    const updated = await markProposalSent(id, user.id, parsed.data.to, ip);
    await logActivity({
      userId: user.id,
      action: "proposal.send",
      entity: "proposal",
      entityId: id,
      meta: { number: detail.number, to: parsed.data.to },
      ip,
    });

    return json({
      ok: true,
      data: serializeProposalDetail(updated),
      message: `Proposal emailed to ${parsed.data.to}.`,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
