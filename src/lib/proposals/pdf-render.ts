import { renderToBuffer } from "@react-pdf/renderer";
import type { ProposalDetailDto } from "@/lib/proposals/dto";
import { ProposalDocument } from "@/lib/proposals/pdf";

const REPLACEMENTS: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201a": "'",
  "\u201b": "'",
  "\u201c": '"',
  "\u201d": '"',
  "\u201e": '"',
  "\u2013": "-",
  "\u2014": "-",
  "\u2015": "-",
  "\u2026": "...",
  "\u2022": "-",
  "\u00d7": "x",
  "\u2192": "->",
  "\u2190": "<-",
  "\u00a3": "GBP ",
  "\u20ac": "EUR ",
  "\u00a5": "JPY ",
};

function pdfText(value: string): string {
  let output = String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  for (const [from, to] of Object.entries(REPLACEMENTS)) {
    output = output.split(from).join(to);
  }
  return output.replace(/[^\t\n\r\x20-\x7e\xa0-\xff]/g, "?");
}

function sanitizeDetail(detail: ProposalDetailDto): ProposalDetailDto {
  return {
    ...detail,
    number: pdfText(detail.number),
    status: pdfText(detail.status) as ProposalDetailDto["status"],
    companyName: pdfText(detail.companyName),
    contactName: pdfText(detail.contactName),
    contactRole: pdfText(detail.contactRole),
    contactEmail: pdfText(detail.contactEmail),
    subject: pdfText(detail.subject),
    greeting: pdfText(detail.greeting),
    opening: pdfText(detail.opening),
    valueBlock: pdfText(detail.valueBlock),
    servicesBlock: pdfText(detail.servicesBlock),
    whyUsBlock: pdfText(detail.whyUsBlock),
    nextStepsBlock: pdfText(detail.nextStepsBlock),
    closing: pdfText(detail.closing),
    fullText: pdfText(detail.fullText),
    tone: pdfText(detail.tone),
    relationship: pdfText(detail.relationship),
    bespokeScope: pdfText(detail.bespokeScope),
    desiredOutcome: pdfText(detail.desiredOutcome),
    callToAction: pdfText(detail.callToAction),
    industry: pdfText(detail.industry),
    companyContext: pdfText(detail.companyContext),
    sourceLetter: pdfText(detail.sourceLetter),
    senderName: pdfText(detail.senderName),
    senderTitle: pdfText(detail.senderTitle),
    senderEmail: pdfText(detail.senderEmail),
    senderPhone: pdfText(detail.senderPhone),
    senderWebsite: pdfText(detail.senderWebsite),
    logoUrl: pdfText(detail.logoUrl),
    createdByName: pdfText(detail.createdByName),
    approvedByName: pdfText(detail.approvedByName),
  };
}

export async function renderProposalPdf(
  detail: ProposalDetailDto,
  logoUrl?: string | null,
): Promise<Buffer> {
  const safe = sanitizeDetail(detail);
  try {
    return await renderToBuffer(ProposalDocument({ detail: safe, logoUrl: logoUrl ?? undefined }));
  } catch (err) {
    if (!logoUrl) throw err;
    return renderToBuffer(ProposalDocument({ detail: safe }));
  }
}
