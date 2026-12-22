import { sanitizeHeader } from "@/lib/mail";
import { getProposalService } from "@/lib/proposals/catalog";
import type {
  ProposalProfileDto,
  ProposalRelationship,
  ProposalServiceSnapshot,
  ProposalTone,
} from "@/lib/proposals/dto";

export interface ComposeProposalInput {
  profile: ProposalProfileDto;
  companyName: string;
  contactName: string;
  contactRole: string;
  contactEmail: string;
  industry: string;
  companyContext: string;
  opportunity: string;
  sourceLetter?: string;
  tone: ProposalTone;
  relationship: ProposalRelationship;
  selectedServiceIds: string[];
  bespokeScope: string;
  desiredOutcome: string;
  callToAction: string;
  useAi?: boolean;
}

export interface ComposedProposal {
  subject: string;
  greeting: string;
  opening: string;
  valueBlock: string;
  servicesBlock: string;
  whyUsBlock: string;
  nextStepsBlock: string;
  closing: string;
  fullText: string;
  services: ProposalServiceSnapshot[];
}

const TONE_OPENING: Record<ProposalTone, string> = {
  executive: "I am writing to put a clear, high-value opportunity in front of you.",
  confident:
    "I have been looking at where your organisation is heading, and there is a strong opportunity to move faster with the right technology partner.",
  partnership:
    "I would like to open a practical conversation about where our capabilities can support your priorities.",
};

const RELATIONSHIP_OPENING: Record<ProposalRelationship, string> = {
  new: "Although we may not have worked together yet, our work is built for organisations that want intelligent solutions delivered with measurable impact.",
  existing:
    "Building on the work we have already shared, I want to outline how we can take the next step together with the same focus on practical delivery.",
  referral:
    "Following the introduction, I wanted to send a focused overview of how we can support your organisation.",
};

function line(value: string): string {
  return sanitizeHeader(value, "");
}

function block(value: string): string {
  return value.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function list(items: string[]): string {
  return items.filter(Boolean).map((item) => `- ${line(item)}`).join("\n");
}

export type ProposalLetterParts = {
  subject: string;
  greeting: string;
  opening: string;
  valueBlock: string;
  servicesBlock: string;
  whyUsBlock: string;
  nextStepsBlock: string;
  closing: string;
};

function signatureFor(profile: ProposalProfileDto): string {
  return [
    "Kind regards,",
    profile.signatureName,
    profile.signatureTitle,
    profile.companyName,
    profile.email,
    profile.phone,
    profile.website,
  ]
    .filter(Boolean)
    .join("\n");
}

function section(heading: string | null, body: string): string[] {
  const value = block(body);
  if (!value) return [];
  return heading ? [heading, value, ""] : [value, ""];
}

export function buildFullText(profile: ProposalProfileDto, parts: ProposalLetterParts): string {
  return [
    parts.subject,
    "",
    parts.greeting,
    "",
    parts.opening,
    "",
    ...section(null, parts.valueBlock),
    ...section("WHAT WE CAN DELIVER", parts.servicesBlock),
    ...section("WHY ADAPT TECHNOLOGIES", parts.whyUsBlock),
    ...section("PROPOSED NEXT STEPS", parts.nextStepsBlock),
    ...section(null, parts.closing),
    signatureFor(profile),
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function buildTemplateFullText(profile: ProposalProfileDto, parts: ProposalLetterParts): string {
  return [
    ...section(null, parts.subject),
    ...section(null, parts.greeting),
    ...section(null, parts.opening),
    ...section("WHY THIS MATTERS", parts.valueBlock),
    ...section("WHAT WE CAN DELIVER", parts.servicesBlock),
    ...section("WHY ADAPT TECHNOLOGIES", parts.whyUsBlock),
    ...section("PROPOSED NEXT STEPS", parts.nextStepsBlock),
    ...section(null, parts.closing),
    signatureFor(profile),
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function composeProposalLetter(input: ComposeProposalInput): ComposedProposal {
  const profile = input.profile;
  const company = line(input.companyName) || "your organisation";
  const contact = line(input.contactName) || "Team";
  const industry = line(input.industry);
  const context = block(input.companyContext);
  const opportunity = block(input.opportunity);
  const bespokeScope = block(input.bespokeScope);
  const desiredOutcome = line(input.desiredOutcome);
  const callToAction = line(input.callToAction);

  const services = input.selectedServiceIds
    .map((id) => getProposalService(id))
    .filter((service): service is NonNullable<typeof service> => Boolean(service))
    .map((service) => ({ ...service, deliverables: [...service.deliverables], outcomes: [...service.outcomes] }));

  const primary = services[0];
  const focus = opportunity
    ? line(opportunity.split("\n")[0] || opportunity).slice(0, 80)
    : primary?.title || "a smarter technology roadmap";

  const subject = sanitizeHeader(`${company} × ${profile.companyName} — ${focus}`, "(no subject)");
  const greeting = `Dear ${contact},`;

  const opening = [
    TONE_OPENING[input.tone],
    RELATIONSHIP_OPENING[input.relationship],
    industry
      ? `Our focus is on practical technology for ${industry}, shaped around the realities of your operating environment.`
      : "Our focus is on practical technology shaped around the realities of your operating environment.",
    context ? `We noted: ${context}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const valueBlock = [
    `${profile.companyName} exists to deliver ${profile.tagline || "intelligent solutions with real impact"}.`,
    profile.valueProposition,
    opportunity ? `For ${company}, the immediate opportunity is ${opportunity}` : "",
    desiredOutcome ? `The outcome to aim for is clear: ${desiredOutcome}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const servicesBlock = [
    ...services.flatMap((service, index) => [
      `${index + 1}. ${service.title} — ${service.headline}`,
      `   What we can provide: ${service.deliverables.join("; ")}.`,
      `   Value to you: ${service.outcomes.join("; ")}.`,
      `   Our approach: ${service.differentiator}`,
    ]),
    bespokeScope ? `Bespoke scope: ${bespokeScope}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const proof = profile.proofPoints.filter(Boolean);
  const differentiators = profile.differentiators.filter(Boolean);
  const whyUsBlock = [
    `Organisations work with ${profile.companyName} because we combine ${profile.tagline || "strong engineering with practical delivery"}.`,
    differentiators.length ? list(differentiators) : "",
    proof.length ? `Evidence and framing you can rely on:\n${list(proof)}` : "",
    "Every engagement is scoped around decision, delivery and adoption — not technology for its own sake.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const nextStepsBlock = [
    "1. A focused 20-minute discovery conversation to confirm priorities, constraints and success measures.",
    `2. A short written scope with the recommended services, delivery stages, indicative timeline and investment outline for ${company}.`,
    "3. A reviewed proposal and a practical kickoff plan once you are comfortable moving ahead.",
    callToAction ? `Preferred next action: ${callToAction}` : "",
    contact ? `Please reply to this email or reach ${contact} directly at ${input.contactEmail}.` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const closing =
    input.relationship === "existing"
      ? `I would welcome the chance to build on the work already underway and take the next step with you.`
      : `If the timing is right, I would welcome a direct conversation and the opportunity to show what we can deliver for ${company}.`;

  const parts = {
    subject,
    greeting,
    opening,
    valueBlock,
    servicesBlock,
    whyUsBlock,
    nextStepsBlock,
    closing,
  };

  return {
    ...parts,
    fullText: buildFullText(profile, parts),
    services,
  };
}
