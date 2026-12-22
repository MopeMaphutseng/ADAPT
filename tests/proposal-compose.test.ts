import { describe, it, expect } from "vitest";
import { composeProposalLetter } from "@/lib/proposals/compose";
import type { ProposalProfileDto } from "@/lib/proposals/dto";

const profile: ProposalProfileDto = {
  companyName: "ADAPT Technologies",
  tagline: "practical technology for ambitious teams",
  valueProposition: "We turn complex operational needs into working software and connected hardware.",
  differentiators: ["Delivery-led engineering", "One team across hardware, software and data"],
  proofPoints: ["Founded in Lesotho", "Prototype-to-deployment delivery"],
  signatureName: "Mope Maphutseng",
  signatureTitle: "Founder",
  email: "hello@adapttechnologies.co.za",
  phone: "+266 5000 0000",
  website: "https://adapttechnologies.co.za",
  logoUrl: "/invoice-logo.png",
  theme: "adapt",
};

const brief = {
  profile,
  companyName: "Lithunya Holdings",
  contactName: "Thabo Mokoena",
  contactRole: "Operations Director",
  contactEmail: "thabo@lithunya.example",
  industry: "manufacturing",
  companyContext: "They operate multiple sites and want better visibility.",
  opportunity: "live visibility across sites and faster fault response",
  tone: "executive" as const,
  relationship: "new" as const,
  selectedServiceIds: ["embedded-iot", "ai-software"],
  bespokeScope: "Pilot on two sites.",
  desiredOutcome: "Faster decisions from live field data",
  callToAction: "A discovery call this week",
};

describe("composeProposalLetter", () => {
  it("uses only supplied facts and selected catalogue services", () => {
    const result = composeProposalLetter(brief);

    expect(result.subject).toContain("Lithunya Holdings");
    expect(result.subject).toContain("ADAPT Technologies");
    expect(result.greeting).toBe("Dear Thabo Mokoena,");
    expect(result.opening).toContain("manufacturing");
    expect(result.opening).toContain("They operate multiple sites");
    expect(result.valueBlock).toContain(profile.valueProposition);
    expect(result.servicesBlock).toContain("Embedded Systems & IoT");
    expect(result.servicesBlock).toContain("AI & Software Development");
    expect(result.servicesBlock).toContain("Pilot on two sites.");
    expect(result.whyUsBlock).toContain("Delivery-led engineering");
    expect(result.whyUsBlock).toContain("Prototype-to-deployment delivery");
    expect(result.nextStepsBlock).toContain("A discovery call this week");
    expect(result.services).toHaveLength(2);
    expect(result.fullText).toContain("WHAT WE CAN DELIVER");
    expect(result.fullText).toContain("Mope Maphutseng");
  });

  it("does not invent proof or metrics when the profile is empty", () => {
    const result = composeProposalLetter({
      ...brief,
      profile: { ...profile, differentiators: [], proofPoints: [], tagline: "" },
      companyContext: "",
      bespokeScope: "",
      callToAction: "",
      selectedServiceIds: ["unknown-service"],
    });

    expect(result.services).toHaveLength(0);
    expect(result.whyUsBlock).not.toContain("-");
    expect(result.fullText).not.toContain("%");
    expect(result.fullText).not.toContain("certified");
    expect(result.fullText).not.toContain("award");
  });

  it("sanitizes header injection attempts", () => {
    const result = composeProposalLetter({
      ...brief,
      companyName: "Acme\r\nBcc: victim@example.com",
      contactName: "X\nTo: victim@example.com",
    });

    expect(result.subject).not.toContain("\r");
    expect(result.subject).not.toContain("\n");
    expect(result.greeting).not.toContain("\n");
  });
});
