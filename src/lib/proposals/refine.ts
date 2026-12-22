import { sanitizeHeader } from "@/lib/mail";
import {
  buildFullText,
  buildTemplateFullText,
  type ComposedProposal,
  type ComposeProposalInput,
} from "@/lib/proposals/compose";

type SectionKey = "subject" | "greeting" | "opening" | "value" | "services" | "whyUs" | "nextSteps" | "closing" | "signature";

interface ExistingLetter {
  subject: string;
  greeting: string;
  opening: string;
  value: string;
  services: string;
  whyUs: string;
  nextSteps: string;
  closing: string;
}

const HEADINGS: Array<{ key: SectionKey; pattern: RegExp }> = [
  { key: "subject", pattern: /^(subject|re|title)\s*[:—-]/i },
  { key: "greeting", pattern: /^dear\b/i },
  { key: "value", pattern: /^(why this matters|value|approach|solution|the opportunity|opportunity|proposed approach)\b/i },
  { key: "services", pattern: /^(what we can deliver|services|service|scope|deliverables|what we will deliver|what we can provide|solution scope)\b/i },
  { key: "whyUs", pattern: /^(why adapt|why us|our advantage|our experience|proof|credibility|track record)\b/i },
  { key: "nextSteps", pattern: /^(next steps|timeline|plan|schedule|proposed next steps|way forward|implementation)\b/i },
  { key: "closing", pattern: /^(closing|conclusion|final thoughts|in closing)\b/i },
  { key: "signature", pattern: /^(kind regards|regards|best regards|sincerely|yours faithfully|yours sincerely|warm regards)\b/i },
];

function clean(value: string, max: number): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

function detectHeading(line: string): SectionKey | null {
  const value = line.trim().replace(/^[#*\d.)\s-]+/, "");
  if (!value || value.length > 90) return null;
  for (const heading of HEADINGS) {
    if (heading.pattern.test(value)) return heading.key;
  }
  if (/^[A-Z][A-Z0-9 &/,.'-]{3,90}$/.test(value)) {
    const upper = value.toUpperCase();
    if (upper.includes("SERVICE") || upper.includes("DELIVER")) return "services";
    if (upper.includes("WHY") || upper.includes("PROOF")) return "whyUs";
    if (upper.includes("NEXT") || upper.includes("TIMELINE") || upper.includes("PLAN")) return "nextSteps";
    if (upper.includes("VALUE") || upper.includes("OPPORTUNITY") || upper.includes("APPROACH")) return "value";
    if (upper.includes("CLOSING") || upper.includes("CONCLUSION")) return "closing";
  }
  return null;
}

function joinBucket(lines: string[]): string {
  return lines
    .join("\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function parseExistingLetter(text: string): ExistingLetter {
  const buckets: Record<SectionKey, string[]> = {
    subject: [],
    greeting: [],
    opening: [],
    value: [],
    services: [],
    whyUs: [],
    nextSteps: [],
    closing: [],
    signature: [],
  };
  const value = clean(text, 30000);
  let current: SectionKey = "opening";

  for (const raw of value.split("\n")) {
    const line = raw.trim();
    if (!line) {
      if (current !== "signature") buckets[current].push("");
      continue;
    }
    const heading = detectHeading(line);
    if (heading) {
      current = heading;
      continue;
    }
    buckets[current].push(line);
  }

  return {
    subject: joinBucket(buckets.subject),
    greeting: joinBucket(buckets.greeting),
    opening: joinBucket(buckets.opening),
    value: joinBucket(buckets.value),
    services: joinBucket(buckets.services),
    whyUs: joinBucket(buckets.whyUs),
    nextSteps: joinBucket(buckets.nextSteps),
    closing: joinBucket(buckets.closing),
  };
}

function fingerprint(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function mergeSections(user: string, generated: string, max: number): string {
  const seen = new Set<string>();
  const parts: string[] = [];
  let length = 0;

  for (const source of [user, generated]) {
    for (const paragraph of clean(source, max).split(/\n{2,}/)) {
      const value = paragraph.trim();
      if (!value) continue;
      const key = fingerprint(value);
      if (seen.has(key)) continue;
      seen.add(key);
      const next = length + value.length + (parts.length ? 2 : 0);
      if (next > max) break;
      parts.push(value);
      length = next;
    }
  }

  return parts.join("\n\n");
}

export function composeFromExistingLetter(
  input: ComposeProposalInput,
  fallback: ComposedProposal,
): ComposedProposal {
  const existing = parseExistingLetter(input.sourceLetter ?? "");
  const subject = sanitizeHeader(existing.subject || fallback.subject, fallback.subject).slice(0, 300);
  const greeting = clean(existing.greeting || fallback.greeting, 300);
  const opening = mergeSections(existing.opening, fallback.opening, 8000);
  const valueBlock = mergeSections(existing.value, fallback.valueBlock, 12000);
  const servicesBlock = mergeSections(existing.services, fallback.servicesBlock, 20000);
  const whyUsBlock = mergeSections(existing.whyUs, fallback.whyUsBlock, 12000);
  const nextStepsBlock = mergeSections(existing.nextSteps, fallback.nextStepsBlock, 12000);
  const closing = mergeSections(existing.closing, fallback.closing, 6000);
  const parts = {
    subject: subject || fallback.subject,
    greeting: greeting || fallback.greeting,
    opening: opening || fallback.opening,
    valueBlock: valueBlock || fallback.valueBlock,
    servicesBlock: servicesBlock || fallback.servicesBlock,
    whyUsBlock: whyUsBlock || fallback.whyUsBlock,
    nextStepsBlock: nextStepsBlock || fallback.nextStepsBlock,
    closing: closing || fallback.closing,
  };

  return {
    ...parts,
    fullText: buildFullText(input.profile, parts),
    services: fallback.services,
  };
}

export function composeFromTemplateLetter(
  input: ComposeProposalInput,
  fallback: ComposedProposal,
): ComposedProposal {
  const template = parseExistingLetter(input.sourceLetter ?? "");
  const parts = {
    subject: sanitizeHeader(template.subject || fallback.subject, fallback.subject).slice(0, 300) || fallback.subject,
    greeting: clean(template.greeting || fallback.greeting, 300) || fallback.greeting,
    opening: clean(template.opening, 8000),
    valueBlock: clean(template.value, 12000),
    servicesBlock: clean(template.services, 20000),
    whyUsBlock: clean(template.whyUs, 12000),
    nextStepsBlock: clean(template.nextSteps, 12000),
    closing: clean(template.closing, 6000),
  };

  return {
    ...parts,
    fullText: buildTemplateFullText(input.profile, parts),
    services: fallback.services,
  };
}
