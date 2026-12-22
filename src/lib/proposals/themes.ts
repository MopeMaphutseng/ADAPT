import type { ProposalTheme } from "@/lib/proposals/dto";

export interface ProposalThemeOption {
  id: ProposalTheme;
  label: string;
  accent: string;
  accentSoft: string;
  ink: string;
  soft: string;
  band: string;
}

export const PROPOSAL_THEMES: ProposalThemeOption[] = [
  {
    id: "adapt",
    label: "ADAPT teal",
    accent: "#0e7490",
    accentSoft: "#e6f4f7",
    ink: "#0f172a",
    soft: "#f5f7fa",
    band: "#083344",
  },
  {
    id: "midnight",
    label: "Midnight blue",
    accent: "#4338ca",
    accentSoft: "#eef2ff",
    ink: "#111827",
    soft: "#f7f8fc",
    band: "#1e1b4b",
  },
  {
    id: "forest",
    label: "Forest green",
    accent: "#15803d",
    accentSoft: "#ecfdf3",
    ink: "#102a1c",
    soft: "#f4faf5",
    band: "#14532d",
  },
  {
    id: "sunset",
    label: "Sunset orange",
    accent: "#c2410c",
    accentSoft: "#fff1e7",
    ink: "#2b1a13",
    soft: "#fff8f3",
    band: "#7c2d12",
  },
  {
    id: "graphite",
    label: "Executive graphite",
    accent: "#475569",
    accentSoft: "#f1f5f9",
    ink: "#0f172a",
    soft: "#f8fafc",
    band: "#1e293b",
  },
];

export function normalizeProposalTheme(value: string | null | undefined): ProposalTheme {
  return PROPOSAL_THEMES.some((theme) => theme.id === value) ? (value as ProposalTheme) : "adapt";
}

export function getProposalTheme(value: string | null | undefined): ProposalThemeOption {
  return PROPOSAL_THEMES.find((theme) => theme.id === value) ?? PROPOSAL_THEMES[0];
}
