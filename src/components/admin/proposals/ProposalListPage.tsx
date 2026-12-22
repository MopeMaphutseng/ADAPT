"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiGet, ClientError } from "@/lib/client";
import type { ProposalRowDto } from "@/lib/proposals/dto";
import { ErrorBanner, fmtDate, StatusBadge } from "@/components/admin/proposals/ProposalBits";

interface ListData {
  rows: ProposalRowDto[];
  total: number;
  page: number;
  pageSize: number;
}

type Stats = Record<"DRAFT" | "APPROVED" | "SENT" | "ARCHIVED", number>;

const TABS = ["ALL", "DRAFT", "APPROVED", "SENT", "ARCHIVED"] as const;

export function ProposalListPage() {
  const [data, setData] = useState<ListData>({ rows: [], total: 0, page: 1, pageSize: 25 });
  const [stats, setStats] = useState<Stats>({ DRAFT: 0, APPROVED: 0, SENT: 0, ARCHIVED: 0 });
  const [tab, setTab] = useState<(typeof TABS)[number]>("ALL");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      apiGet<ListData>("/api/admin/proposals", {
        status: tab === "ALL" ? undefined : tab,
        q: search || undefined,
        page,
        pageSize: 25,
      }),
      apiGet<Stats>("/api/admin/proposals/stats"),
    ])
      .then(([list, summary]) => {
        if (!active) return;
        setData(list);
        setStats(summary);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof ClientError ? err.message : "Could not load proposals.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, search, page]);

  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Proposal Letters</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Write precise, high-impact proposal letters for companies using ADAPT&apos;s live service catalogue and brand voice.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/proposals/settings" className="btn-secondary">
            Brand voice
          </Link>
          <Link href="/admin/proposals/new" className="btn-primary">
            New proposal
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(["DRAFT", "APPROVED", "SENT", "ARCHIVED"] as const).map((key) => (
          <div key={key} className="card p-4">
            <p className="text-xs uppercase tracking-wider text-slate-500">{key}</p>
            <p className="mt-2 text-2xl font-semibold text-white">{stats[key]}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setTab(value);
                  setPage(1);
                }}
                className={`chip ${tab === value ? "border-accent-500/60 bg-accent-500/10 text-accent-200" : "border-slate-700 text-slate-400"}`}
              >
                {value.charAt(0) + value.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search company, contact, number…"
            className="input w-full sm:w-72"
            aria-label="Search proposals"
          />
        </div>

        <ErrorBanner message={error} />

        {loading ? (
          <p className="px-4 py-10 text-center text-sm text-slate-500">Loading proposals…</p>
        ) : data.rows.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm text-slate-400">No proposals found.</p>
            <Link href="/admin/proposals/new" className="btn-primary mt-4 inline-flex">
              Write the first proposal
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900/60 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Number</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {data.rows.map((row) => (
                  <tr
                    key={row.id}
                    className="cursor-pointer hover:bg-slate-900/40"
                    onClick={() => {
                      window.location.assign(`/admin/proposals/${row.id}`);
                    }}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      <Link href={`/admin/proposals/${row.id}`} className="hover:text-accent-300" onClick={(e) => e.stopPropagation()}>
                        {row.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{row.companyName}</p>
                      <p className="text-xs text-slate-500">{row.contactEmail}</p>
                    </td>
                    <td className="max-w-md px-4 py-3 text-slate-300">
                      <p className="truncate">{row.subject}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{fmtDate(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 ? (
          <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
            <span>
              Page {page} of {pages} · {data.total} proposals
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={page >= pages}
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
