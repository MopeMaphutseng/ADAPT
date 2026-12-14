import type { Metadata } from "next";
import { requireInvoiceAccess } from "@/lib/invoices/access";
import { InvoiceDetailPage } from "@/components/admin/invoices/InvoiceDetailPage";

export const metadata: Metadata = { title: "Invoice — Admin" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireInvoiceAccess();
  const { id } = await params;
  return <InvoiceDetailPage invoiceId={id} />;
}
