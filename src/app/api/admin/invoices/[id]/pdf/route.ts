import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/db";
import { handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { idParam } from "@/lib/validation";
import {
  getInvoiceProfile,
  invoiceDetailInclude,
  serializeInvoiceDetail,
  serializeProfile,
} from "@/lib/invoices/service";
import { buildPaymentDetails } from "@/lib/invoices/payment-details";
import { resolveInvoiceLogo } from "@/lib/invoices/logo";
import { InvoiceDocument } from "@/lib/invoices/pdf";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminUser(req, "invoices.manage");
    const { id } = await ctx.params;
    if (!idParam.safeParse(id).success) throw new ApiError(400, "Invalid invoice id.");

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: invoiceDetailInclude,
    });
    if (!invoice) throw new ApiError(404, "Invoice not found.");

    const profile = serializeProfile(await getInvoiceProfile());
    const detail = serializeInvoiceDetail(invoice);
    const buffer = await renderToBuffer(
      InvoiceDocument({
        invoice: detail,
        logoUrl: await resolveInvoiceLogo(detail.business.logoUrl ?? profile.logoUrl),
        paymentDetails: detail.paymentInstructions || buildPaymentDetails(profile),
      }),
    );

    const download = new URL(req.url).searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="Invoice-${detail.number}.pdf"`,
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
