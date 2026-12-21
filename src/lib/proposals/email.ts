import { escapeHtml } from "@/lib/mail";
import type { ProposalDetailDto } from "@/lib/proposals/dto";

function paragraphs(value: string): string {
  return value
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#334155;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function composeProposalEmail(
  detail: ProposalDetailDto,
  message?: string,
): { text: string; html: string } {
  const intro = message?.trim() || `Please find proposal ${detail.number} attached.`;
  const text = [intro, "", detail.fullText].join("\n");

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fa;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;border:1px solid #dbe1ea;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="background:#0f172a;padding:20px 28px;color:#ffffff;">
                <div style="font-size:18px;font-weight:bold;letter-spacing:0.5px;">${escapeHtml(detail.senderName)}</div>
                <div style="font-size:13px;opacity:0.9;margin-top:2px;">${escapeHtml(detail.senderTitle)} · ${escapeHtml(detail.companyName)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px;">
                <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(intro)}</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse;margin-bottom:20px;">
                  <tr>
                    <td style="padding:7px 0;color:#5b6472;">Proposal</td>
                    <td style="padding:7px 0;text-align:right;font-weight:bold;">${escapeHtml(detail.number)}</td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;color:#5b6472;border-top:1px solid #eef2f6;">Prepared for</td>
                    <td style="padding:7px 0;text-align:right;border-top:1px solid #eef2f6;">${escapeHtml(detail.companyName)}</td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;color:#5b6472;border-top:1px solid #eef2f6;">Date</td>
                    <td style="padding:7px 0;text-align:right;border-top:1px solid #eef2f6;">${escapeHtml(formatDate(detail.createdAt))}</td>
                  </tr>
                </table>
                <div style="border-top:1px solid #eef2f6;padding-top:18px;">${paragraphs(detail.fullText)}</div>
                <p style="margin:18px 0 0;font-size:12px;color:#64748b;">The full letter is also attached as a PDF.</p>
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
