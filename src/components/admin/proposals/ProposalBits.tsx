"use client";

import type { ProposalStatusValue } from "@/lib/proposals/dto";

const STATUS_META: Record<ProposalStatusValue, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-slate-700/60 text-slate-200 border-slate-600" },
  APPROVED: { label: "Approved", className: "bg-cyan-500/10 text-cyan-300 border-cyan-500/40" },
  SENT: { label: "Sent", className: "bg-emerald-500/10 text-emerald-300 border-emerald-500/40" },
  ARCHIVED: { label: "Archived", className: "bg-slate-800 text-slate-400 border-slate-700" },
};

export function StatusBadge({ status }: { status: ProposalStatusValue }) {
  const meta = STATUS_META[status] ?? STATUS_META.DRAFT;
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.className}`}>
      {meta.label}
    </span>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
    >
      {message}
    </div>
  );
}

export function fmtDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function fmtDateTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}
