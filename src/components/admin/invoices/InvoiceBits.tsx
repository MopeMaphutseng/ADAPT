"use client";

import { formatMoney } from "@/lib/invoices/money";
import type { EffectiveStatus, InvoiceStatus } from "@/lib/invoices/dto";

export const STATUS_META: Record<
  EffectiveStatus,
  { label: string; className: string }
> = {
  DRAFT: { label: "Draft", className: "border-slate-600/60 bg-slate-700/30 text-slate-300" },
  SENT: { label: "Sent", className: "border-cyan-500/40 bg-cyan-500/10 text-cyan-200" },
  PARTIALLY_PAID: {
    label: "Partially paid",
    className: "border-amber-500/40 bg-amber-500/10 text-amber-200",
  },
  PAID: { label: "Paid", className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" },
  OVERDUE: { label: "Overdue", className: "border-red-500/40 bg-red-500/10 text-red-200" },
  CANCELLED: { label: "Cancelled", className: "border-slate-700 bg-slate-800/60 text-slate-400" },
};

export function StatusBadge({ status }: { status: EffectiveStatus | InvoiceStatus | string }) {
  const meta = STATUS_META[status as EffectiveStatus] ?? {
    label: String(status),
    className: "border-slate-600/60 bg-slate-700/30 text-slate-300",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function money(cents: number, currency: string): string {
  return formatMoney(cents, currency);
}

export function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
    >
      {message}
    </p>
  );
}
