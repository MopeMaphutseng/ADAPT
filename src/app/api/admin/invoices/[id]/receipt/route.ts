import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/db";
import { handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { idParam } from "@/lib/validation";
import {
  decimalToCents,
  getInvoiceProfile,
  invoiceDetailInclude,
  serializeInvoiceDetail,
} from "@/lib/invoices/service";
import { resolveInvoiceLogo } from "@/lib/invoices/logo";
import { ReceiptDocument } from "@/lib/invoices/pdf";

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
    if (decimalToCents(invoice.amountPaid) <= 0) {
      throw new ApiError(409, "Record a payment before generating a receipt.");
    }

    const profile = await getInvoiceProfile();
    const detail = serializeInvoiceDetail(invoice);
    const buffer = await renderToBuffer(
      ReceiptDocument({
        invoice: detail,
        logoUrl: await resolveInvoiceLogo(detail.business.logoUrl ?? profile.logoUrl),
      }),
    );

    const download = new URL(req.url).searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="Receipt-${detail.number}.pdf"`,
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
