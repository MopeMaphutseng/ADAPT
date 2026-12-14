import { NextRequest } from "next/server";
import { json, handleRouteError, requireAdminUser } from "@/lib/api-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { invoiceProfileSchema } from "@/lib/invoices/validation";
import {
  getInvoiceProfile,
  serializeProfile,
  updateInvoiceProfile,
} from "@/lib/invoices/service";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    await requireAdminUser(req, "invoices.manage");
    const profile = await getInvoiceProfile();
    return json({ ok: true, data: serializeProfile(profile) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireAdminUser(req, "invoices.manage");
    assertSameOrigin(req);

    const body = await req.json().catch(() => null);
    const parsed = invoiceProfileSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { ok: false, error: "Please review the business profile and try again.", issues: parsed.error.issues },
        422,
      );
    }

    const profile = await updateInvoiceProfile(parsed.data, user);

    await logActivity({
      userId: user.id,
      action: "invoice.profile.update",
      entity: "invoiceProfile",
      entityId: profile.id,
      meta: { name: profile.name },
      ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return json({ ok: true, data: serializeProfile(profile) });
  } catch (err) {
    return handleRouteError(err);
  }
}
