"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus, Search, RefreshCw, FileText, ChevronLeft, ChevronRight } from "lucide-react";
import { apiGet, ClientError } from "@/lib/client";
import type { InvoiceListRow, InvoiceStats } from "@/lib/invoices/dto";
import { ErrorBanner, StatusBadge, fmtDate, money } from "@/components/admin/invoices/InvoiceBits";

type Tab = "ALL" | "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "CANCELLED";

interface ListResult {
  rows: InvoiceListRow[];
  total: number;
  page: number;
  pageSize: number;
}

const TABS: { key: Tab; label: string; countKey?: keyof InvoiceStats["counts"] }[] = [
  { key: "ALL", label: "All", countKey: "all" },
  { key: "DRAFT", label: "Draft", countKey: "draft" },
  { key: "SENT", label: "Sent", countKey: "sent" },
  { key: "PAID", label: "Paid", countKey: "paid" },
  { key: "OVERDUE", label: "Overdue", countKey: "overdue" },
  { key: "CANCELLED", label: "Cancelled", countKey: "cancelled" },
];

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "cyan" | "amber" | "emerald" | "red";
}) {
  const tones = {
    cyan: "text-cyan-300",
    amber: "text-amber-300",
    emerald: "text-emerald-300",
    red: "text-red-300",
  };
  return (
    <div className="rounded-xl border border-slate-800 bg-ink-900/60 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-2 text-xl font-semibold tracking-tight ${tone ? tones[tone] : "text-white"}`}>
        {value}
      </p>
    </div>
  );
}

export function InvoiceListPage() {
  const [tab, setTab] = useState<Tab>("ALL");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<InvoiceListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [stats, setStats] = useState<InvoiceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let active = true;
    apiGet<InvoiceStats>("/api/admin/invoices/stats")
      .then((s) => {
        if (active) setStats(s);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await apiGet<ListResult>("/api/admin/invoices", {
        status: tab,
        q: debouncedQ,
        page,
        pageSize,
      });
      setRows(res.rows);
      setTotal(res.total);
      setPageSize(res.pageSize);
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Failed to load invoices.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, debouncedQ, page, pageSize]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currency = rows[0]?.currency ?? "LSL";
  const countFor = (key: Tab) => {
    if (!stats) return null;
    if (key === "SENT") return stats.counts.sent + stats.counts.partiallyPaid;
    const item = TABS.find((t) => t.key === key);
    return item?.countKey ? stats.counts[item.countKey] : null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Invoices</h1>
          <p className="mt-1 text-sm text-slate-400">
            Issue branded invoices, record payments and follow up on overdue balances.
          </p>
          <div className="mt-2 flex flex-wrap gap-4 text-sm">
            <Link href="/admin/invoices/customers" className="text-accent-300 hover:text-accent-200">
              Customers
            </Link>
            <Link href="/admin/invoices/products" className="text-accent-300 hover:text-accent-200">
              Products &amp; services
            </Link>
            <Link href="/admin/invoices/settings" className="text-accent-300 hover:text-accent-200">
              Invoice settings
            </Link>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="btn-secondary"
            aria-label="Refresh invoices"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </button>
          <Link href="/admin/invoices/new" className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New invoice
          </Link>
        </div>
      </div>

      {stats ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Invoiced (not cancelled)"
            value={money(stats.totals.invoicedCents, currency)}
          />
          <StatCard
            label="Outstanding"
            value={money(stats.totals.outstandingCents, currency)}
            tone="cyan"
          />
          <StatCard
            label="Overdue balance"
            value={money(stats.totals.overdueCents, currency)}
            tone="red"
          />
          <StatCard
            label="Paid to date"
            value={money(stats.totals.paidCents, currency)}
            tone="emerald"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-800 bg-ink-900/50 p-1">
          {TABS.map((t) => {
            const count = countFor(t.key);
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  setPage(1);
                }}
                aria-pressed={active}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-accent-500/15 text-white ring-1 ring-accent-500/40"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t.label}
                {count !== null ? (
                  <span className="ml-1.5 text-xs text-slate-500">{count}</span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search number, customer, PO…"
            aria-label="Search invoices"
            className="input pl-9"
          />
        </div>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <div className="card text-sm text-slate-400">Loading invoices…</div>
      ) : rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-14 text-center">
          <FileText className="h-8 w-8 text-slate-600" aria-hidden="true" />
          <div>
            <p className="font-medium text-white">No invoices found</p>
            <p className="mt-1 text-sm text-slate-400">
              {debouncedQ || tab !== "ALL"
                ? "Try a different tab or search term."
                : "Create your first invoice to get started."}
            </p>
          </div>
          {!debouncedQ && tab === "ALL" ? (
            <Link href="/admin/invoices/new" className="btn-primary mt-1">
              <Plus className="h-4 w-4" aria-hidden="true" />
              New invoice
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800">
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[860px] text-left">
              <thead className="bg-ink-900/70">
                <tr>
                  <th className="table-th">Invoice</th>
                  <th className="table-th">Customer</th>
                  <th className="table-th">Issued</th>
                  <th className="table-th">Due</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Total</th>
                  <th className="table-th text-right">Balance</th>
                  <th className="table-th text-right">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map((row) => (
                  <tr key={row.id} className="bg-ink-900/30 hover:bg-ink-900/60">
                    <td className="table-td">
                      <Link
                        href={`/admin/invoices/${row.id}`}
                        className="font-medium text-white hover:text-accent-300"
                      >
                        {row.number}
                      </Link>
                    </td>
                    <td className="table-td">
                      <span className="text-white">{row.customerName}</span>
                      {row.customerCompany ? (
                        <span className="block text-xs text-slate-500">{row.customerCompany}</span>
                      ) : null}
                    </td>
                    <td className="table-td">{fmtDate(row.issueDate)}</td>
                    <td className="table-td">{fmtDate(row.dueDate)}</td>
                    <td className="table-td">
                      <StatusBadge status={row.effectiveStatus} />
                    </td>
                    <td className="table-td text-right font-medium text-white">
                      {money(row.totalCents, row.currency)}
                    </td>
                    <td className="table-td text-right">
                      {row.balanceCents > 0 ? (
                        <span
                          className={
                            row.effectiveStatus === "OVERDUE"
                              ? "font-medium text-red-300"
                              : "text-slate-300"
                          }
                        >
                          {money(row.balanceCents, row.currency)}
                        </span>
                      ) : (
                        <span className="text-emerald-300">Settled</span>
                      )}
                    </td>
                    <td className="table-td text-right">
                      <Link
                        href={`/admin/invoices/${row.id}`}
                        className="text-sm font-medium text-accent-300 hover:text-accent-200"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {total > pageSize ? (
        <div className="flex items-center justify-between text-sm text-slate-400">
          <p>
            Page {page} of {totalPages} · {total} invoice{total === 1 ? "" : "s"}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="btn-secondary !px-3 !py-1.5 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="btn-secondary !px-3 !py-1.5 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
