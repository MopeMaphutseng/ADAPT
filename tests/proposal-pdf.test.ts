// react-pdf document renderer
import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { resolveInvoiceLogo } from "@/lib/invoices/logo";
import { ProposalDocument } from "@/lib/proposals/pdf";
import type { ProposalDetailDto } from "@/lib/proposals/dto";

const detail: ProposalDetailDto = {
  id: "proposal-1",
  number: "ADAPT-PROP-2026-0001",
  status: "DRAFT",
  companyName: "Teboho Projects",
  contactName: "Lerato Teboho",
  contactRole: "Managing Director",
  contactEmail: "info@teboho.example",
  subject: "Teboho Projects × ADAPT Technologies — field reporting",
  greeting: "Dear Lerato,",
  opening: "I am writing to put a clear opportunity in front of you.",
  valueBlock: "We deliver practical technology with measurable impact.",
  servicesBlock: "1. AI & Software Development — practical systems.",
  whyUsBlock: "We build for African operating realities.",
  nextStepsBlock: "1. A focused discovery conversation.",
  closing: "I would welcome a direct conversation.",
  fullText:
    "Dear Lerato,\n\nI am writing to put a clear opportunity in front of you.\n\nWHAT WE CAN DELIVER\n\n1. AI & Software Development — practical systems.",
  tone: "executive",
  relationship: "new",
  selectedServices: ["ai-software"],
  serviceSnapshot: [],
  bespokeScope: "",
  desiredOutcome: "Faster approvals",
  callToAction: "A short call",
  industry: "construction",
  companyContext: "Regional infrastructure projects.",
  opportunity: "Field reporting",
  sourceLetter: "",
  theme: "adapt",
  senderName: "Pula Maliboho",
  senderTitle: "Founder",
  senderEmail: "admin@adapt.test",
  senderPhone: "",
  senderWebsite: "",
  logoUrl: "/invoice-logo.png",
  approvedAt: null,
  createdByName: "Pula Maliboho",
  approvedByName: "",
  createdAt: "2026-12-21T00:00:00.000Z",
  updatedAt: "2026-12-21T00:00:00.000Z",
  sentAt: null,
  events: [],
};

describe("proposal PDF", () => {
  it("renders a downloadable PDF with the brand logo", async () => {
    const logoUrl = await resolveInvoiceLogo(detail.logoUrl);
    const buffer = await renderToBuffer(ProposalDocument({ detail, logoUrl: logoUrl ?? undefined }));
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 4).toString()).toBe("%PDF");
  });
});
