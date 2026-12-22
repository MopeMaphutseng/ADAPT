import { getProposalService } from "@/lib/proposals/catalog";
import type {
  ProposalProfileDto,
  ProposalRelationship,
  ProposalTheme,
  ProposalTone,
} from "@/lib/proposals/dto";

export interface ProposalTemplate {
  id: string;
  label: string;
  description: string;
  tone: ProposalTone;
  relationship: ProposalRelationship;
  theme: ProposalTheme;
  recommendedServiceIds: string[];
  body: string;
}

const FULL_PROPOSAL = `Subject: {{companyName}} × {{profileName}} — {{opportunityShort}}

Dear {{contactName}},

I am writing to set out a practical way {{profileName}} can support {{companyName}}{{industryPhrase}}. {{contextSentence}}

Why this matters
{{opportunitySentence}} {{outcomeSentence}}

What we can deliver
{{servicesList}}
{{scopeSentence}}

Why ADAPT Technologies
{{whyUs}}

Proposed next steps
1. A focused 20-minute discovery conversation to confirm priorities, constraints and success measures for {{companyName}}.
2. A short written scope with the recommended services, delivery stages, indicative timeline and investment outline.
3. A reviewed proposal and a practical kickoff plan once you are comfortable moving ahead.
{{ctaSentence}}`;

const PILOT_PROJECT = `Subject: A bounded pilot for {{companyName}} — {{opportunityShort}}

Dear {{contactName}},

Rather than start with a large commitment, we recommend a short, bounded pilot that proves value in the part of {{companyName}}'s operation where the need is clearest. {{contextSentence}}

Why this matters
{{opportunitySentence}} {{outcomeSentence}}

What we can deliver
{{servicesList}}
The pilot will agree success measures up front, deliver a working increment, and finish with a plain-language review of what to repeat, adjust or scale.
{{scopeSentence}}

Why ADAPT Technologies
{{whyUs}}

Proposed next steps
1. A 20-minute scoping conversation to choose one high-value use case and define what success looks like.
2. A short pilot plan with scope, timeline, owners and a clear stop-or-scale decision point.
3. Delivery, handover and a practical recommendation for the next stage.
{{ctaSentence}}`;

const DISCOVERY_OUTREACH = `Subject: A quick conversation about {{companyName}} × {{profileName}}

Dear {{contactName}},

I am writing to open a focused conversation about where {{profileName}} can support {{companyName}}{{industryPhrase}}. {{contextSentence}}

{{opportunitySentence}} {{outcomeSentence}}

Proposed next steps
Would you be open to a 20-minute discovery call to confirm whether there is a practical fit? If so, I will send a short agenda and a few targeted questions beforehand.
{{ctaSentence}}`;

const FOLLOW_UP = `Subject: Following up — {{opportunityShort}} for {{companyName}}

Dear {{contactName}},

Thank you for the conversation about {{companyName}}. I wanted to follow up in writing with a clear summary of where we can help and what a practical next step looks like.

Why this matters
{{opportunitySentence}} {{outcomeSentence}}

What we can deliver
{{servicesList}}
{{scopeSentence}}

Proposed next steps
1. Confirm the priority use case and success measures from our discussion.
2. Send a short written scope, staged plan and investment outline for {{companyName}}.
3. Agree the kickoff date once the scope is approved.
{{ctaSentence}}`;

const PARTNERSHIP = `Subject: Working together with {{companyName}} — {{opportunityShort}}

Dear {{contactName}},

I would like to explore a practical partnership between {{companyName}} and {{profileName}}{{industryPhrase}}. {{contextSentence}}

Why this matters
{{opportunitySentence}} {{outcomeSentence}}

What we can deliver
{{servicesList}}
We would work alongside your team with clear ownership on both sides, shared decision points and documentation your people can use after delivery.
{{scopeSentence}}

Why ADAPT Technologies
{{whyUs}}

Proposed next steps
1. A short working session to map the opportunity, roles and constraints.
2. A joint scope with stages, measures and a review cadence.
3. A pilot or first delivery milestone agreed by both teams.
{{ctaSentence}}`;

export const PROPOSAL_TEMPLATES: ProposalTemplate[] = [
  {
    id: "blank",
    label: "Start from scratch",
    description: "No template. Paste your own letter or build from the short brief below.",
    tone: "executive",
    relationship: "new",
    theme: "adapt",
    recommendedServiceIds: [],
    body: "",
  },
  {
    id: "full-proposal",
    label: "Full proposal letter",
    description: "Complete formal proposal with opportunity, services, proof points and next steps.",
    tone: "executive",
    relationship: "new",
    theme: "adapt",
    recommendedServiceIds: ["ai-software"],
    body: FULL_PROPOSAL,
  },
  {
    id: "pilot-project",
    label: "Pilot / proof of value",
    description: "Low-risk bounded pilot with success measures and a stop-or-scale decision.",
    tone: "confident",
    relationship: "new",
    theme: "forest",
    recommendedServiceIds: ["ai-software", "embedded-iot"],
    body: PILOT_PROJECT,
  },
  {
    id: "discovery-outreach",
    label: "Short outreach",
    description: "Brief executive note inviting a focused 20-minute discovery conversation.",
    tone: "partnership",
    relationship: "new",
    theme: "midnight",
    recommendedServiceIds: ["technology-consulting"],
    body: DISCOVERY_OUTREACH,
  },
  {
    id: "follow-up",
    label: "Follow-up after a meeting",
    description: "Recap a conversation, confirm the opportunity and propose a clear next step.",
    tone: "executive",
    relationship: "existing",
    theme: "sunset",
    recommendedServiceIds: ["ai-software"],
    body: FOLLOW_UP,
  },
  {
    id: "partnership",
    label: "Partnership proposal",
    description: "Collaborative joint-delivery letter with shared ownership and review cadence.",
    tone: "partnership",
    relationship: "referral",
    theme: "graphite",
    recommendedServiceIds: ["technology-consulting", "ai-software"],
    body: PARTNERSHIP,
  },
];

export const PROPOSAL_TEMPLATE_MAP = new Map(PROPOSAL_TEMPLATES.map((t) => [t.id, t]));

export function getProposalTemplate(id: string): ProposalTemplate | undefined {
  return PROPOSAL_TEMPLATE_MAP.get(id);
}

export interface ProposalTemplateInput {
  companyName?: string;
  contactName?: string;
  industry?: string;
  companyContext?: string;
  opportunity?: string;
  bespokeScope?: string;
  desiredOutcome?: string;
  callToAction?: string;
  selectedServiceIds?: string[];
  profile?: Pick<ProposalProfileDto, "companyName" | "tagline" | "differentiators" | "proofPoints">;
}

function single(value: string | undefined | null): string {
  return String(value ?? "")
    .replace(/\r\n?/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function paragraph(value: string | undefined | null): string {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function bullets(values: string[]): string {
  return values.filter(Boolean).map((value) => `- ${single(value)}`).join("\n");
}

export function renderProposalTemplate(id: string, input: ProposalTemplateInput): string {
  const template = getProposalTemplate(id);
  if (!template || !template.body) return "";

  const company = single(input.companyName) || "your organisation";
  const contact = single(input.contactName) || "Team";
  const industry = single(input.industry);
  const context = paragraph(input.companyContext);
  const opportunity = paragraph(input.opportunity);
  const bespokeScope = paragraph(input.bespokeScope);
  const desiredOutcome = single(input.desiredOutcome);
  const callToAction = single(input.callToAction);
  const profileName = single(input.profile?.companyName) || "ADAPT Technologies";
  const profileTagline = single(input.profile?.tagline) || "intelligent solutions with real impact";
  const differentiators = bullets(input.profile?.differentiators ?? []);
  const proofPoints = bullets(input.profile?.proofPoints ?? []);

  const services = (input.selectedServiceIds ?? [])
    .map((serviceId) => getProposalService(serviceId))
    .filter((service): service is NonNullable<typeof service> => Boolean(service));

  const servicesList = services.length
    ? services.map((service, index) => `${index + 1}. ${service.title} — ${service.headline}`).join("\n")
    : "1. The services agreed during discovery, scoped around your priorities.";

  const whyUs = [
    `Organisations work with ${profileName} because we combine ${profileTagline}.`,
    differentiators,
    proofPoints ? `Evidence and framing you can rely on:\n${proofPoints}` : "",
    "Every engagement is scoped around decision, delivery and adoption — not technology for its own sake.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const values: Record<string, string> = {
    companyName: company,
    contactName: contact,
    profileName,
    industryPhrase: industry ? ` in ${industry}` : "",
    contextSentence: context ? `We noted: ${context}` : "",
    opportunityShort: single(opportunity.split("\n")[0] || services[0]?.title || "a practical technology opportunity").slice(0, 80),
    opportunitySentence: opportunity
      ? `The immediate opportunity is ${opportunity.replace(/\n+/g, " ")}.`
      : `There is a clear opportunity to put practical technology to work for ${company}.`,
    outcomeSentence: desiredOutcome ? `The outcome to aim for is ${desiredOutcome}.` : "",
    servicesList,
    scopeSentence: bespokeScope ? `Bespoke scope to include: ${bespokeScope}` : "",
    whyUs,
    ctaSentence: callToAction ? `Preferred next action: ${callToAction}.` : "",
  };

  return template.body.replace(/\{\{(\w+)\}\}/g, (match, key: string) => values[key] ?? match).trim();
}
