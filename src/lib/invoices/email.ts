import { escapeHtml } from "@/lib/mail";
import { formatMoney } from "@/lib/invoices/money";
import type { InvoiceDetail } from "@/lib/invoices/dto";

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

interface ComposeInput {
  invoice: InvoiceDetail;
  message?: string | null;
  paymentDetails?: string | null;
}

export function composeInvoiceEmail({
  invoice,
  message,
  paymentDetails,
}: ComposeInput): { text: string; html: string } {
  const greetName =
    invoice.customer.contactPerson || invoice.customer.name || "there";
  const money = (cents: number) => formatMoney(cents, invoice.currency);
  const business = invoice.business.name;
  const details = paymentDetails || invoice.paymentInstructions;

  const lines = [
    `Dear ${greetName},`,
    "",
    message?.trim() ||
      `Please find attached invoice ${invoice.number} from ${business}.`,
    "",
    `Invoice number: ${invoice.number}`,
    `Issue date: ${formatDate(invoice.issueDate)}`,
    `Due date: ${formatDate(invoice.dueDate)}`,
    `Total: ${money(invoice.totals.totalCents)}`,
  ];
  if (invoice.totals.amountPaidCents > 0) {
    lines.push(
      `Amount paid: ${money(invoice.totals.amountPaidCents)}`,
      `Balance due: ${money(invoice.totals.balanceCents)}`,
    );
  }
  if (details) {
    lines.push("", "Payment details:", details);
  }
  if (invoice.terms) {
    lines.push("", `Terms: ${invoice.terms}`);
  }
  lines.push(
    "",
    "The invoice PDF is attached to this email.",
    "",
    `Kind regards,`,
    business,
  );
  if (invoice.business.email) lines.push(invoice.business.email);
  if (invoice.business.phone) lines.push(invoice.business.phone);

  const text = lines.join("\n");

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fa;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #dbe1ea;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="background:#0e7490;padding:20px 28px;color:#ffffff;">
                <div style="font-size:18px;font-weight:bold;letter-spacing:0.5px;">${escapeHtml(business)}</div>
                <div style="font-size:13px;opacity:0.9;margin-top:2px;">Invoice ${escapeHtml(invoice.number)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px;">
                <p style="margin:0 0 14px;font-size:15px;">Dear ${escapeHtml(greetName)},</p>
                <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">
                  ${escapeHtml(message?.trim() || `Please find attached invoice ${invoice.number} from ${business}.`)}
                </p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-collapse:collapse;">
                  <tr>
                    <td style="padding:8px 0;color:#5b6472;">Invoice number</td>
                    <td style="padding:8px 0;text-align:right;font-weight:bold;">${escapeHtml(invoice.number)}</td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;color:#5b6472;border-top:1px solid #eef2f6;">Issue date</td>
                    <td style="padding:8px 0;text-align:right;border-top:1px solid #eef2f6;">${escapeHtml(formatDate(invoice.issueDate))}</td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;color:#5b6472;border-top:1px solid #eef2f6;">Due date</td>
                    <td style="padding:8px 0;text-align:right;border-top:1px solid #eef2f6;">${escapeHtml(formatDate(invoice.dueDate))}</td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;color:#5b6472;border-top:1px solid #eef2f6;">Total</td>
                    <td style="padding:8px 0;text-align:right;font-weight:bold;border-top:1px solid #eef2f6;">${escapeHtml(money(invoice.totals.totalCents))}</td>
                  </tr>
                  ${
                    invoice.totals.amountPaidCents > 0
                      ? `<tr>
                    <td style="padding:8px 0;color:#5b6472;border-top:1px solid #eef2f6;">Balance due</td>
                    <td style="padding:8px 0;text-align:right;font-weight:bold;border-top:1px solid #eef2f6;">${escapeHtml(money(invoice.totals.balanceCents))}</td>
                  </tr>`
                      : ""
                  }
                </table>
                ${
                  details
                    ? `<div style="margin-top:20px;padding:14px 16px;background:#e6f4f7;border-radius:6px;">
                  <div style="font-size:12px;font-weight:bold;letter-spacing:0.8px;color:#0e7490;margin-bottom:6px;">PAYMENT DETAILS</div>
                  <div style="font-size:13px;line-height:1.6;color:#334155;white-space:pre-line;">${escapeHtml(details)}</div>
                </div>`
                    : ""
                }
                ${
                  invoice.terms
                    ? `<div style="margin-top:16px;font-size:12px;line-height:1.6;color:#5b6472;">${escapeHtml(invoice.terms)}</div>`
                    : ""
                }
                <p style="margin:20px 0 0;font-size:13px;color:#334155;">The invoice PDF is attached to this email.</p>
                <p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#334155;">
                  Kind regards,<br />
                  <strong>${escapeHtml(business)}</strong>
                  ${invoice.business.email ? `<br />${escapeHtml(invoice.business.email)}` : ""}
                  ${invoice.business.phone ? `<br />${escapeHtml(invoice.business.phone)}` : ""}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:14px 28px;background:#f8fafc;border-top:1px solid #eef2f6;font-size:11px;color:#8a94a3;">
                ${escapeHtml(business)}
                ${invoice.business.address ? ` &middot; ${escapeHtml(invoice.business.address)}` : ""}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { text, html };
}
