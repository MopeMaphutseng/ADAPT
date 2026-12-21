import type { Metadata } from "next";
import { requireProposalAccess } from "@/lib/proposals/access";
import { ProposalForm } from "@/components/admin/proposals/ProposalForm";

export const metadata: Metadata = { title: "New Proposal Letter — Admin" };

export default async function Page() {
  await requireProposalAccess();
  return <ProposalForm />;
}
