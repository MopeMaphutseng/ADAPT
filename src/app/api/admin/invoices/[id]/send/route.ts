import { NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/db";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { idParam } from "@/lib/validation";
import { getEnv } from "@/lib/env";
import { sendNotificationMail } from "@/lib/mail";
import { sendInvoiceSchema } from "@/lib/invoices/validation";
import {
  getInvoiceProfile,
  invoiceDetailInclude,
  markInvoiceSent,
  serializeInvoiceDetail,
  serializeProfile,
} from "@/lib/invoices/service";
import { buildPaymentDetails } from "@/lib/invoices/payment-details";
import { composeInvoiceEmail } from "@/lib/invoices/email";
import { resolveInvoiceLogo } from "@/lib/invoices/logo";
import { InvoiceDocument } from "@/lib/invoices/pdf";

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

    if (!getEnv("SMTP_HOST")) {
      throw new ApiError(
        503,
        "Email delivery is not configured. Add SMTP settings on the server, or download the PDF and send it manually.",
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = sendInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the email and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: invoiceDetailInclude,
    });
    if (!invoice) throw new ApiError(404, "Invoice not found.");
    if (invoice.status === "CANCELLED") {
      throw new ApiError(409, "Cannot email a cancelled invoice.");
    }

    const profile = serializeProfile(await getInvoiceProfile());
    const detail = serializeInvoiceDetail(invoice);
    const paymentDetails = detail.paymentInstructions || buildPaymentDetails(profile);

    const pdf = await renderToBuffer(
      InvoiceDocument({
        invoice: detail,
        logoUrl: await resolveInvoiceLogo(detail.business.logoUrl ?? profile.logoUrl),
        paymentDetails,
      }),
    );

    const email = composeInvoiceEmail({
      invoice: detail,
      message: parsed.data.message,
      paymentDetails,
    });

    const sent = await sendNotificationMail({
      to: parsed.data.to,
      subject: parsed.data.subject,
      text: email.text,
      html: email.html,
      attachments: [
        {
          filename: `Invoice-${detail.number}.pdf`,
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
    const updated = await markInvoiceSent(
      id,
      user,
      `Invoice emailed to ${parsed.data.to}.`,
      ip,
    );

    await logActivity({
      userId: user.id,
      action: "invoice.send",
      entity: "invoice",
      entityId: id,
      meta: { number: invoice.number, to: parsed.data.to },
      ip,
    });

    return json({
      ok: true,
      data: serializeInvoiceDetail(updated),
      message: `Invoice emailed to ${parsed.data.to}.`,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
