import type { Metadata } from "next";
import { requireProposalAccess } from "@/lib/proposals/access";
import { ProposalSettingsPage } from "@/components/admin/proposals/ProposalSettingsPage";

export const metadata: Metadata = { title: "Proposal Profile — Admin" };

export default async function Page() {
  await requireProposalAccess();
  return <ProposalSettingsPage />;
}
