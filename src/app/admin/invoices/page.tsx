import type { Metadata } from "next";
import { requireInvoiceAccess } from "@/lib/invoices/access";
import { InvoiceListPage } from "@/components/admin/invoices/InvoiceListPage";

export const metadata: Metadata = { title: "Invoices — Admin" };

export default async function Page() {
  await requireInvoiceAccess();
  return <InvoiceListPage />;
}
