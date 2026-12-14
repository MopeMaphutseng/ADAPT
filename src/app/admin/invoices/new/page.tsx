import type { Metadata } from "next";
import { requireInvoiceAccess } from "@/lib/invoices/access";
import { InvoiceForm } from "@/components/admin/invoices/InvoiceForm";

export const metadata: Metadata = { title: "New invoice — Admin" };

export default async function Page() {
  await requireInvoiceAccess();
  return <InvoiceForm />;
}
