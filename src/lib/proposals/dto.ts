export type ProposalStatusValue = "DRAFT" | "APPROVED" | "SENT" | "ARCHIVED";
export type ProposalTone = "executive" | "confident" | "partnership";
export type ProposalRelationship = "new" | "existing" | "referral";
export type ProposalTheme = "adapt" | "midnight" | "forest" | "sunset" | "graphite";

export interface ProposalProfileDto {
  companyName: string;
  tagline: string;
  valueProposition: string;
  differentiators: string[];
  proofPoints: string[];
  signatureName: string;
  signatureTitle: string;
  email: string;
  phone: string;
  website: string;
  logoUrl: string;
  theme: ProposalTheme;
}

export interface ProposalServiceSnapshot {
  id: string;
  title: string;
  category: string;
  summary: string;
  headline: string;
  deliverables: string[];
  outcomes: string[];
  differentiator: string;
}

export interface ProposalRowDto {
  id: string;
  number: string;
  status: ProposalStatusValue;
  companyName: string;
  contactName: string;
  contactEmail: string;
  subject: string;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
}

export interface ProposalEventDto {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
  actorName: string;
}

export interface ProposalDetailDto extends ProposalRowDto {
  contactRole: string;
  industry: string;
  companyContext: string;
  opportunity: string;
  sourceLetter: string;
  tone: string;
  relationship: string;
  theme: ProposalTheme;
  selectedServices: string[];
  serviceSnapshot: ProposalServiceSnapshot[];
  bespokeScope: string;
  desiredOutcome: string;
  callToAction: string;
  greeting: string;
  opening: string;
  valueBlock: string;
  servicesBlock: string;
  whyUsBlock: string;
  nextStepsBlock: string;
  closing: string;
  fullText: string;
  senderName: string;
  senderTitle: string;
  senderEmail: string;
  senderPhone: string;
  senderWebsite: string;
  logoUrl: string;
  approvedAt: string | null;
  createdByName: string;
  approvedByName: string;
  events: ProposalEventDto[];
}
