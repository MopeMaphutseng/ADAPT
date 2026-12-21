import type { Metadata } from "next";
import { requireProposalAccess } from "@/lib/proposals/access";
import { ProposalDetailPage } from "@/components/admin/proposals/ProposalDetailPage";

export const metadata: Metadata = { title: "Proposal Letter — Admin" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireProposalAccess();
  const { id } = await params;
  return <ProposalDetailPage proposalId={id} />;
}
