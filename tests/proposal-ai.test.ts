import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ProposalProfileDto } from "@/lib/proposals/dto";

vi.mock("@/lib/ai/providers", () => ({
  completeWithFallback: vi.fn(),
}));

import { completeWithFallback } from "@/lib/ai/providers";
import { draftProposalWithAi } from "@/lib/proposals/ai";
import { composeProposalLetter } from "@/lib/proposals/compose";

const mocked = vi.mocked(completeWithFallback);

const profile: ProposalProfileDto = {
  companyName: "ADAPT Technologies",
  tagline: "practical technology for ambitious teams",
  valueProposition: "Working systems that solve real operational problems.",
  differentiators: ["Delivery-led engineering"],
  proofPoints: ["Built in Lesotho"],
  signatureName: "Mope Maphutseng",
  signatureTitle: "Founder",
  email: "hello@adapttechnologies.co.za",
  phone: "+266 5000 0000",
  website: "https://adapttechnologies.co.za",
  logoUrl: "/invoice-logo.png",
  theme: "adapt",
};

const input = {
  profile,
  companyName: "Lithunya Holdings",
  contactName: "Thabo Mokoena",
  contactRole: "Operations Director",
  contactEmail: "thabo@lithunya.example",
  industry: "manufacturing",
  companyContext: "They operate multiple sites.",
  opportunity: "live site visibility",
  tone: "executive" as const,
  relationship: "new" as const,
  selectedServiceIds: ["embedded-iot"],
  bespokeScope: "Pilot two sites.",
  desiredOutcome: "Faster decisions",
  callToAction: "A discovery call",
};

const validDraft = {
  subject: "Lithunya Holdings × ADAPT Technologies — practical site visibility\r\nBcc: attacker@example.com",
  greeting: "Dear Thabo Mokoena,",
  opening: "A focused opening that uses only the supplied brief.",
  valueBlock: "A practical value statement.",
  servicesBlock: "1. Embedded Systems & IoT — measurable environments.",
  whyUsBlock: "Delivery-led engineering with local context.",
  nextStepsBlock: "1. Discovery call.",
  closing: "I would welcome a direct conversation.",
};

describe("proposal AI drafting", () => {
  beforeEach(() => {
    mocked.mockReset();
  });

  it("uses validated, sanitized AI copy while preserving catalogue services", async () => {
    mocked.mockResolvedValue({
      content: `\`\`\`json\n${JSON.stringify(validDraft)}\n\`\`\``,
      provider: "openai",
    });

    const fallback = composeProposalLetter(input);
    const result = await draftProposalWithAi(input, fallback);

    expect(result).not.toBeNull();
    expect(result?.provider).toBe("openai");
    expect(result?.composed.subject).not.toContain("\r");
    expect(result?.composed.subject).not.toContain("\n");
    expect(result?.composed.opening).toBe(validDraft.opening);
    expect(result?.composed.services).toEqual(fallback.services);
    expect(result?.composed.fullText).toContain(validDraft.opening);
    expect(result?.composed.fullText).toContain("Mope Maphutseng");
  });

  it("falls back when the model output is invalid", async () => {
    mocked.mockResolvedValue({ content: "not json", provider: "openai" });
    const fallback = composeProposalLetter(input);
    expect(await draftProposalWithAi(input, fallback)).toBeNull();
  });

  it("skips the model when AI is disabled", async () => {
    const fallback = composeProposalLetter(input);
    expect(await draftProposalWithAi({ ...input, useAi: false }, fallback)).toBeNull();
    expect(mocked).not.toHaveBeenCalled();
  });
});
