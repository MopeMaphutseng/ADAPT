import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { json, handleRouteError, requireAdminUser, ApiError } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { processImageUpload, storeProcessedImage } from "@/lib/upload";
import {
  getInvoiceProfile,
  serializeProfile,
  updateInvoiceProfile,
} from "@/lib/invoices/service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "No image file provided.");

    const processed = await processImageUpload(file);
    const stored = await storeProcessedImage(processed);

    const current = await getInvoiceProfile();
    const profile = await updateInvoiceProfile(
      {
        name: current.name,
        address: current.address ?? "",
        email: current.email ?? "",
        phone: current.phone ?? "",
        website: current.website ?? "",
        registrationNumber: current.registrationNumber ?? "",
        taxId: current.taxId ?? "",
        logoUrl: stored.url,
        bankName: current.bankName ?? "",
        bankAccountName: current.bankAccountName ?? "",
        bankAccountNumber: current.bankAccountNumber ?? "",
        bankBranch: current.bankBranch ?? "",
        bankSwift: current.bankSwift ?? "",
        mobileMoney: current.mobileMoney ?? "",
        paymentReference: current.paymentReference ?? "",
        paymentNotes: current.paymentNotes ?? "",
        defaultCurrency: current.defaultCurrency,
        defaultPaymentTerms: current.defaultPaymentTerms ?? "",
        defaultTaxRate: String(current.defaultTaxRate),
        defaultNotes: current.defaultNotes ?? "",
        defaultTerms: current.defaultTerms ?? "",
        defaultWarranty: current.defaultWarranty ?? "",
        defaultDeliveryInfo: current.defaultDeliveryInfo ?? "",
      },
      user,
    );

    await logActivity({
      userId: user.id,
      action: "invoice.profile.logo",
      entity: "invoiceProfile",
      entityId: profile.id,
      meta: { url: stored.url },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: serializeProfile(profile) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);

    const current = await getInvoiceProfile();
    const profile = await prisma.invoiceBusinessProfile.update({
      where: { id: current.id },
      data: { logoUrl: null, updatedById: user.id },
    });

    await logActivity({
      userId: user.id,
      action: "invoice.profile.logo.remove",
      entity: "invoiceProfile",
      entityId: profile.id,
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: serializeProfile(profile) });
  } catch (err) {
    return handleRouteError(err);
  }
}
