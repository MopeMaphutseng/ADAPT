import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { userHasPermission } from "@/lib/permissions";

/**
 * Server-side guard for invoice pages. Middleware only proves the visitor is a
 * signed-in admin; this additionally proves they hold the invoicing permission,
 * so the financial module cannot be reached by ordinary admin roles even by
 * typing the URL directly.
 */
export async function requireInvoiceAccess() {
  const session = await getSessionUser();
  if (!session) redirect("/admin/login");

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: { role: true },
  });
  if (!user || !user.active) redirect("/admin/login");
  if (!userHasPermission(user.role.name, "invoices.manage", user.role.permissions)) {
    redirect("/admin");
  }
  return user;
}
