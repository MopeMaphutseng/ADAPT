import type { Metadata } from "next";
import { requireInvoiceAccess } from "@/lib/invoices/access";
import { ProductsPage } from "@/components/admin/invoices/ProductsPage";

export const metadata: Metadata = { title: "Invoice products — Admin" };

export default async function Page() {
  await requireInvoiceAccess();
  return <ProductsPage />;
}
