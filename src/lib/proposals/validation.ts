import { z } from "zod";
import { isSafeUrlOrPath } from "@/lib/safe-url";
import { PROPOSAL_SERVICE_MAP } from "@/lib/proposals/catalog";
import { PROPOSAL_TEMPLATE_MAP } from "@/lib/proposals/templates";

const optionalText = (max: number) =>
  z.string().trim().max(max, "This field is too long.").optional().default("");

const optionalEmail = () =>
  z.string().trim().email("Enter a valid email.").max(160).optional().default("");

const optionalUrl = () =>
  z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .refine((v) => !v || isSafeUrlOrPath(v), "Enter a valid URL or path.");

export const proposalInputSchema = z.object({
  idempotencyKey: z.string().trim().max(100).optional(),
  companyName: z.string().trim().min(1, "Company name is required.").max(160),
  contactName: optionalText(120),
  contactRole: optionalText(120),
  contactEmail: z.string().trim().email("Enter a valid contact email.").max(160),
  industry: optionalText(160),
  companyContext: optionalText(3000),
  opportunity: optionalText(3000),
  sourceLetter: optionalText(30000),
  templateId: z
    .string()
    .trim()
    .refine((value) => PROPOSAL_TEMPLATE_MAP.has(value), "Unknown letter template.")
    .optional(),
  tone: z.enum(["executive", "confident", "partnership"]).default("executive"),
  relationship: z.enum(["new", "existing", "referral"]).default("new"),
  theme: z.enum(["adapt", "midnight", "forest", "sunset", "graphite"]).default("adapt"),
  selectedServiceIds: z
    .array(z.string().trim())
    .min(1, "Select at least one service.")
    .max(20),
  bespokeScope: optionalText(4000),
  desiredOutcome: optionalText(1000),
  callToAction: optionalText(1000),
  useAi: z.boolean().optional().default(false),
});

export const proposalUpdateSchema = z.object({
  subject: z.string().trim().min(1, "Subject is required.").max(300),
  greeting: z.string().trim().min(1, "Greeting is required.").max(300),
  opening: z.string().trim().min(1, "Opening is required.").max(8000),
  valueBlock: z.string().trim().min(1, "Value statement is required.").max(12000),
  servicesBlock: z.string().trim().min(1, "Services section is required.").max(20000),
  whyUsBlock: z.string().trim().min(1, "Why ADAPT section is required.").max(12000),
  nextStepsBlock: z.string().trim().min(1, "Next steps are required.").max(12000),
  closing: z.string().trim().min(1, "Closing is required.").max(6000),
  theme: z.enum(["adapt", "midnight", "forest", "sunset", "graphite"]).optional(),
});

export const proposalProfileSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required.").max(160),
  tagline: optionalText(200),
  valueProposition: z.string().trim().min(1, "Value proposition is required.").max(4000),
  differentiators: z.array(z.string().trim().max(300)).max(20),
  proofPoints: z.array(z.string().trim().max(500)).max(20),
  signatureName: z.string().trim().min(1, "Signature name is required.").max(160),
  signatureTitle: z.string().trim().min(1, "Signature title is required.").max(160),
  email: optionalEmail(),
  phone: optionalText(80),
  website: optionalUrl(),
  logoUrl: optionalUrl(),
  theme: z.enum(["adapt", "midnight", "forest", "sunset", "graphite"]).default("adapt"),
});

export const sendProposalSchema = z.object({
  to: z.string().trim().email("Enter a valid recipient email.").max(160),
  subject: z.string().trim().min(1, "Subject is required.").max(300),
  message: optionalText(4000),
});

export const proposalStatusSchema = z.object({
  action: z.enum(["approve", "archive", "reopen"]),
});

export function validateServiceSelection(ids: string[]): string | null {
  const unique = new Set(ids);
  if (unique.size !== ids.length) return "Duplicate services are not allowed.";
  for (const id of ids) {
    if (!PROPOSAL_SERVICE_MAP.has(id)) return "One or more selected services are invalid.";
  }
  return null;
}
