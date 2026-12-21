import type { Metadata } from "next";
import { requireProposalAccess } from "@/lib/proposals/access";
import { ProposalListPage } from "@/components/admin/proposals/ProposalListPage";

export const metadata: Metadata = { title: "Proposal Letters — Admin" };

export default async function Page() {
  await requireProposalAccess();
  return <ProposalListPage />;
}
