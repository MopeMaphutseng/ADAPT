import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/api-auth";
import { logActivity } from "@/lib/audit";
import {
  BRAND_PHILOSOPHY,
  BRAND_POSITION,
  BRAND_TAGLINE,
  BRAND_TALENT,
  COMPANY_NAME,
  FOUNDER_NAME,
  FOUNDER_TITLE,
  PRIMARY_EMAIL,
} from "@/lib/constants";
import { buildFullText, composeProposalLetter } from "@/lib/proposals/compose";
import { draftProposalWithAi } from "@/lib/proposals/ai";
import { composeFromExistingLetter, composeFromTemplateLetter } from "@/lib/proposals/refine";
import { getProposalTemplate, renderProposalTemplate } from "@/lib/proposals/templates";
import { normalizeProposalTheme } from "@/lib/proposals/themes";
import { DEFAULT_INVOICE_LOGO, getInvoiceProfile } from "@/lib/invoices/service";
import type {
  ProposalDetailDto,
  ProposalEventDto,
  ProposalProfileDto,
  ProposalRowDto,
  ProposalServiceSnapshot,
} from "@/lib/proposals/dto";
import type { ProposalStatusValue } from "@/lib/proposals/dto";
import { validateServiceSelection } from "@/lib/proposals/validation";

const DEFAULT_PROFILE: ProposalProfileDto = {
  companyName: COMPANY_NAME,
  tagline: BRAND_TAGLINE,
  valueProposition:
    "We design and build intelligent, practical technology that solves real operational problems and creates measurable value.",
  differentiators: [BRAND_POSITION, BRAND_TALENT, BRAND_PHILOSOPHY],
  proofPoints: ["Building intelligent technology from Lesotho for Africa and the world."],
  signatureName: FOUNDER_NAME,
  signatureTitle: FOUNDER_TITLE,
  email: PRIMARY_EMAIL,
  phone: "",
  website: "",
  logoUrl: DEFAULT_INVOICE_LOGO,
  theme: "adapt",
};

function cleanSourceLetter(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .trim()
    .slice(0, 30000);
}

export const proposalDetailInclude = {
  createdBy: { select: { name: true, email: true } },
  approvedBy: { select: { name: true, email: true } },
  events: {
    orderBy: [{ createdAt: "desc" }],
    include: { actor: { select: { name: true, email: true } } },
  },
} satisfies Prisma.ProposalLetterInclude;

type ProposalWithDetail = Prisma.ProposalLetterGetPayload<{
  include: typeof proposalDetailInclude;
}>;

export function serializeProfile(p: {
  companyName: string;
  tagline: string | null;
  valueProposition: string;
  differentiators: string[];
  proofPoints: string[];
  signatureName: string;
  signatureTitle: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  logoUrl: string | null;
  theme: string;
}): ProposalProfileDto {
  return {
    companyName: p.companyName,
    tagline: p.tagline ?? "",
    valueProposition: p.valueProposition,
    differentiators: p.differentiators,
    proofPoints: p.proofPoints,
    signatureName: p.signatureName,
    signatureTitle: p.signatureTitle,
    email: p.email ?? "",
    phone: p.phone ?? "",
    website: p.website ?? "",
    logoUrl: p.logoUrl ?? "",
    theme: normalizeProposalTheme(p.theme),
  };
}

export async function getProposalProfile(): Promise<ProposalProfileDto> {
  const [p, invoiceProfile] = await Promise.all([
    prisma.proposalProfile.findUnique({ where: { id: "default" } }),
    getInvoiceProfile().catch(() => null),
  ]);
  const profile = p ? serializeProfile(p) : { ...DEFAULT_PROFILE };
  if (!profile.logoUrl.trim()) {
    profile.logoUrl = invoiceProfile?.logoUrl?.trim() || DEFAULT_INVOICE_LOGO;
  }
  if (profile.logoUrl === "/invoice-logo.png") {
    profile.logoUrl = invoiceProfile?.logoUrl?.trim() || DEFAULT_INVOICE_LOGO;
  }
  return profile;
}

export async function updateProposalProfile(
  data: ProposalProfileDto,
  userId?: string,
): Promise<ProposalProfileDto> {
  const saved = await prisma.proposalProfile.upsert({
    where: { id: "default" },
    create: {
      ...data,
      updatedById: userId ?? null,
    },
    update: {
      ...data,
      updatedById: userId ?? null,
    },
  });
  return serializeProfile(saved);
}

export async function nextProposalNumber(tx: Prisma.TransactionClient): Promise<string> {
  const year = new Date().getUTCFullYear();
  const key = `proposal-${year}`;
  const rows = await tx.$queryRaw<Array<{ value: number }>>`
    INSERT INTO "ProposalCounter" ("id", "value", "updatedAt")
    VALUES (${key}, 1, now())
    ON CONFLICT ("id") DO UPDATE
      SET "value" = "ProposalCounter"."value" + 1, "updatedAt" = now()
    RETURNING "value";
  `;
  const value = Number(rows[0]?.value ?? 1);
  return `ADAPT-PROP-${year}-${String(value).padStart(4, "0")}`;
}

function parseSnapshot(value: Prisma.JsonValue | null): ProposalServiceSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value as unknown as ProposalServiceSnapshot[];
}

function serializeEvent(
  e: ProposalWithDetail["events"][number],
): ProposalEventDto {
  return {
    id: e.id,
    action: e.action,
    detail: e.detail ?? "",
    createdAt: e.createdAt.toISOString(),
    actorName: e.actor?.name || "System",
  };
}

export function serializeProposalRow(p: {
  id: string;
  number: string;
  status: ProposalStatusValue;
  companyName: string;
  contactName: string | null;
  contactEmail: string;
  subject: string;
  createdAt: Date;
  updatedAt: Date;
  sentAt: Date | null;
}): ProposalRowDto {
  return {
    id: p.id,
    number: p.number,
    status: p.status,
    companyName: p.companyName,
    contactName: p.contactName ?? "",
    contactEmail: p.contactEmail,
    subject: p.subject,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    sentAt: p.sentAt?.toISOString() ?? null,
  };
}

export function serializeProposalDetail(p: ProposalWithDetail): ProposalDetailDto {
  return {
    ...serializeProposalRow(p),
    contactRole: p.contactRole ?? "",
    industry: p.industry ?? "",
    companyContext: p.companyContext ?? "",
    opportunity: p.opportunity ?? "",
    sourceLetter: p.sourceLetter ?? "",
    tone: p.tone,
    relationship: p.relationship,
    theme: normalizeProposalTheme(p.theme),
    selectedServices: p.selectedServices,
    serviceSnapshot: parseSnapshot(p.serviceSnapshot),
    bespokeScope: p.bespokeScope ?? "",
    desiredOutcome: p.desiredOutcome ?? "",
    callToAction: p.callToAction ?? "",
    greeting: p.greeting,
    opening: p.opening,
    valueBlock: p.valueBlock,
    servicesBlock: p.servicesBlock,
    whyUsBlock: p.whyUsBlock,
    nextStepsBlock: p.nextStepsBlock,
    closing: p.closing,
    fullText: p.fullText,
    senderName: p.senderName,
    senderTitle: p.senderTitle,
    senderEmail: p.senderEmail ?? "",
    senderPhone: p.senderPhone ?? "",
    senderWebsite: p.senderWebsite ?? "",
    logoUrl: p.logoUrl ?? "",
    approvedAt: p.approvedAt?.toISOString() ?? null,
    createdByName: p.createdBy?.name || "Unknown",
    approvedByName: p.approvedBy?.name || "",
    events: p.events.map(serializeEvent),
  };
}

export interface CreateProposalInput {
  idempotencyKey?: string;
  companyName: string;
  contactName: string;
  contactRole: string;
  contactEmail: string;
  industry: string;
  companyContext: string;
  opportunity: string;
  sourceLetter?: string;
  templateId?: string;
  tone: "executive" | "confident" | "partnership";
  relationship: "new" | "existing" | "referral";
  selectedServiceIds: string[];
  bespokeScope: string;
  desiredOutcome: string;
  callToAction: string;
  theme?: "adapt" | "midnight" | "forest" | "sunset" | "graphite";
  useAi?: boolean;
}

export async function createProposal(
  input: CreateProposalInput,
  userId: string,
  ip?: string,
) {
  const invalid = validateServiceSelection(input.selectedServiceIds);
  if (invalid) throw new ApiError(422, invalid);

  if (input.idempotencyKey) {
    const existing = await prisma.proposalLetter.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: proposalDetailInclude,
    });
    if (existing) return existing;
  }

  const profile = await getProposalProfile();
  const theme = normalizeProposalTheme(input.theme || profile.theme);
  const composeInput = { ...input, profile, theme };
  const fallback = composeProposalLetter(composeInput);
  const template = input.templateId ? getProposalTemplate(input.templateId) : undefined;
  const templateLetter =
    template && template.body
      ? cleanSourceLetter(renderProposalTemplate(template.id, { ...input, profile }))
      : "";
  const sourceLetter = templateLetter || cleanSourceLetter(input.sourceLetter);
  const refined = templateLetter
    ? composeFromTemplateLetter({ ...composeInput, sourceLetter: templateLetter }, fallback)
    : sourceLetter
      ? composeFromExistingLetter(composeInput, fallback)
      : null;
  const ai = refined ? null : await draftProposalWithAi(composeInput, fallback);
  const composed = refined ?? ai?.composed ?? fallback;
  const drafting = templateLetter
    ? `Built from the ${template?.label} letter template and ADAPT profile.`
    : refined
      ? "Refined from the letter you supplied, combined with the ADAPT profile and service catalogue."
      : ai
        ? `AI drafting by ${ai.provider}.`
        : "Deterministic drafting.";

  try {
    return await prisma.$transaction(async (tx) => {
      const number = await nextProposalNumber(tx);
      const letter = await tx.proposalLetter.create({
        data: {
          number,
          status: "DRAFT",
          companyName: input.companyName,
          contactName: input.contactName || null,
          contactRole: input.contactRole || null,
          contactEmail: input.contactEmail,
          industry: input.industry || null,
          companyContext: input.companyContext || null,
          opportunity: input.opportunity || null,
          sourceLetter: sourceLetter || null,
          tone: input.tone,
          relationship: input.relationship,
          theme,
          selectedServices: input.selectedServiceIds,
          serviceSnapshot: composed.services as unknown as Prisma.InputJsonValue,
          bespokeScope: input.bespokeScope || null,
          desiredOutcome: input.desiredOutcome || null,
          callToAction: input.callToAction || null,
          subject: composed.subject,
          greeting: composed.greeting,
          opening: composed.opening,
          valueBlock: composed.valueBlock,
          servicesBlock: composed.servicesBlock,
          whyUsBlock: composed.whyUsBlock,
          nextStepsBlock: composed.nextStepsBlock,
          closing: composed.closing,
          fullText: composed.fullText,
          senderName: profile.signatureName,
          senderTitle: profile.signatureTitle,
          senderEmail: profile.email || null,
          senderPhone: profile.phone || null,
          senderWebsite: profile.website || null,
          logoUrl: profile.logoUrl || null,
          idempotencyKey: input.idempotencyKey || null,
          createdById: userId,
          events: {
            create: {
              action: "proposal.create",
              detail: `${drafting} Draft proposal created for ${input.companyName}.`,
              actorId: userId,
              ip,
            },
          },
        },
        include: proposalDetailInclude,
      });
      return letter;
    });
  } catch (err) {
    if (input.idempotencyKey && (err as { code?: string }).code === "P2002") {
      const existing = await prisma.proposalLetter.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: proposalDetailInclude,
      });
      if (existing) return existing;
    }
    throw err;
  }
}

export async function getProposal(id: string) {
  return prisma.proposalLetter.findUnique({
    where: { id },
    include: proposalDetailInclude,
  });
}

export type UpdateProposalInput = {
  subject: string;
  greeting: string;
  opening: string;
  valueBlock: string;
  servicesBlock: string;
  whyUsBlock: string;
  nextStepsBlock: string;
  closing: string;
  theme?: "adapt" | "midnight" | "forest" | "sunset" | "graphite";
};

export async function updateProposalDraft(
  id: string,
  data: UpdateProposalInput,
  userId: string,
  ip?: string,
) {
  const existing = await getProposal(id);
  if (!existing) throw new ApiError(404, "Proposal not found.");
  if (existing.status !== "DRAFT") {
    throw new ApiError(409, "Only draft proposals can be edited. Reopen it first.");
  }

  const profile = await getProposalProfile();
  const fullText = buildFullText(profile, data);

  return prisma.proposalLetter.update({
    where: { id },
    data: {
      ...data,
      theme: data.theme ? normalizeProposalTheme(data.theme) : undefined,
      fullText,
      events: {
        create: {
          action: "proposal.update",
          detail: "Proposal wording updated.",
          actorId: userId,
          ip,
        },
      },
    },
    include: proposalDetailInclude,
  });
}

export async function deleteProposalDraft(id: string, userId: string, ip?: string) {
  const existing = await getProposal(id);
  if (!existing) throw new ApiError(404, "Proposal not found.");
  if (existing.status !== "DRAFT") {
    throw new ApiError(409, "Only draft proposals can be deleted.");
  }
  await prisma.proposalLetter.delete({ where: { id } });
  await logActivity({
    userId,
    action: "proposal.delete",
    entity: "proposal",
    entityId: id,
    meta: { number: existing.number },
    ip,
  });
}

export async function setProposalStatus(
  id: string,
  action: "approve" | "archive" | "reopen",
  userId: string,
  ip?: string,
) {
  const existing = await getProposal(id);
  if (!existing) throw new ApiError(404, "Proposal not found.");

  if (action === "approve" && existing.status !== "DRAFT") {
    throw new ApiError(409, "Only draft proposals can be approved.");
  }
  if (action === "archive" && existing.status === "ARCHIVED") {
    throw new ApiError(409, "Proposal is already archived.");
  }
  if (action === "reopen" && existing.status === "DRAFT") {
    throw new ApiError(409, "Proposal is already a draft.");
  }

  const status: ProposalStatusValue =
    action === "approve" ? "APPROVED" : action === "archive" ? "ARCHIVED" : "DRAFT";

  return prisma.proposalLetter.update({
    where: { id },
    data: {
      status,
      approvedById: action === "approve" ? userId : null,
      approvedAt: action === "approve" ? new Date() : null,
      sentAt: action === "reopen" ? null : existing.sentAt,
      events: {
        create: {
          action: `proposal.${action}`,
          detail: `Status changed from ${existing.status} to ${status}.`,
          actorId: userId,
          ip,
        },
      },
    },
    include: proposalDetailInclude,
  });
}

export async function markProposalSent(id: string, userId: string, to: string, ip?: string) {
  const existing = await getProposal(id);
  if (!existing) throw new ApiError(404, "Proposal not found.");
  if (existing.status !== "APPROVED") {
    throw new ApiError(409, "Approve the proposal before sending it.");
  }
  return prisma.proposalLetter.update({
    where: { id },
    data: {
      status: "SENT",
      sentAt: new Date(),
      events: {
        create: {
          action: "proposal.send",
          detail: `Proposal emailed to ${to}.`,
          actorId: userId,
          ip,
        },
      },
    },
    include: proposalDetailInclude,
  });
}

export async function getProposalStats() {
  const grouped = await prisma.proposalLetter.groupBy({
    by: ["status"],
    _count: { _all: true },
  });
  const counts = { DRAFT: 0, APPROVED: 0, SENT: 0, ARCHIVED: 0 } as Record<
    ProposalStatusValue,
    number
  >;
  for (const row of grouped) counts[row.status] = row._count._all;
  return counts;
}
