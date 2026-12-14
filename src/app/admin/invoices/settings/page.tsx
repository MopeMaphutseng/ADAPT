import type { Metadata } from "next";
import { requireInvoiceAccess } from "@/lib/invoices/access";
import { InvoiceSettingsPage } from "@/components/admin/invoices/InvoiceSettingsPage";

export const metadata: Metadata = { title: "Invoice settings — Admin" };

export default async function Page() {
  await requireInvoiceAccess();
  return <InvoiceSettingsPage />;
}
