import type { InvoiceProfileDto } from "@/lib/invoices/dto";

/**
 * Builds the human-readable payment instructions block from the business
 * profile. Pure (no Prisma) so both the PDF generator and the admin UI can use
 * it. Returns an empty string when no payment details are configured.
 */
export function buildPaymentDetails(
  profile: Pick<
    InvoiceProfileDto,
    | "bankName"
    | "bankAccountName"
    | "bankAccountNumber"
    | "bankBranch"
    | "bankSwift"
    | "mobileMoney"
    | "paymentReference"
    | "paymentNotes"
  >,
): string {
  const lines: string[] = [];

  if (profile.bankName || profile.bankAccountNumber) {
    if (profile.bankName) lines.push(`Bank: ${profile.bankName}`);
    if (profile.bankAccountName) lines.push(`Account name: ${profile.bankAccountName}`);
    if (profile.bankAccountNumber) lines.push(`Account number: ${profile.bankAccountNumber}`);
    if (profile.bankBranch) lines.push(`Branch: ${profile.bankBranch}`);
    if (profile.bankSwift) lines.push(`SWIFT/BIC: ${profile.bankSwift}`);
  }

  if (profile.mobileMoney) lines.push(`Mobile money: ${profile.mobileMoney}`);
  if (profile.paymentReference) lines.push(`Payment reference: ${profile.paymentReference}`);
  if (profile.paymentNotes) lines.push(profile.paymentNotes);

  return lines.join("\n");
}
