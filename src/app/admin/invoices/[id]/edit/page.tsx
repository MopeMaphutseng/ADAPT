import type { Metadata } from "next";
import { requireInvoiceAccess } from "@/lib/invoices/access";
import { InvoiceForm } from "@/components/admin/invoices/InvoiceForm";

export const metadata: Metadata = { title: "Edit invoice — Admin" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireInvoiceAccess();
  const { id } = await params;
  return <InvoiceForm invoiceId={id} />;
}
