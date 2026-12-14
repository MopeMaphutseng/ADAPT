import type { Metadata } from "next";
import { requireInvoiceAccess } from "@/lib/invoices/access";
import { CustomersPage } from "@/components/admin/invoices/CustomersPage";

export const metadata: Metadata = { title: "Invoice customers — Admin" };

export default async function Page() {
  await requireInvoiceAccess();
  return <CustomersPage />;
}
