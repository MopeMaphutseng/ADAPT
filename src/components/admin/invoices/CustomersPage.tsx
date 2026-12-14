"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Pencil, Plus, Search, Trash2, UserRound, X, Loader2 } from "lucide-react";
import { api, apiGet, ClientError } from "@/lib/client";
import { Field, Toggle } from "@/components/admin/fields";
import { ErrorBanner } from "@/components/admin/invoices/InvoiceBits";
import type { CustomerDto } from "@/lib/invoices/dto";

interface FormState {
  name: string;
  company: string;
  contactPerson: string;
  email: string;
  phone: string;
  billingAddress: string;
  reference: string;
  notes: string;
  active: boolean;
}

const empty: FormState = {
  name: "",
  company: "",
  contactPerson: "",
  email: "",
  phone: "",
  billingAddress: "",
  reference: "",
  notes: "",
  active: true,
};

export function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(empty);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setCustomers(await apiGet<CustomerDto[]>("/api/admin/customers", { q: debouncedQ }));
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Failed to load customers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ]);

  function openNew() {
    setEditingId(null);
    setForm(empty);
    setError("");
    setOpen(true);
  }

  function openEdit(c: CustomerDto) {
    setEditingId(c.id);
    setForm({
      name: c.name,
      company: c.company ?? "",
      contactPerson: c.contactPerson ?? "",
      email: c.email ?? "",
      phone: c.phone ?? "",
      billingAddress: c.billingAddress ?? "",
      reference: c.reference ?? "",
      notes: c.notes ?? "",
      active: c.active,
    });
    setError("");
    setOpen(true);
  }

  async function save() {
    setBusy("save");
    setError("");
    try {
      if (editingId) {
        await api(`/api/admin/customers/${editingId}`, { method: "PUT", body: form });
      } else {
        await api("/api/admin/customers", { method: "POST", body: form });
      }
      setOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not save customer.");
    } finally {
      setBusy("");
    }
  }

  async function remove(c: CustomerDto) {
    if (!confirm(`Delete ${c.name}? Customers linked to invoices must be deactivated instead.`)) {
      return;
    }
    setBusy(c.id);
    setError("");
    try {
      await api(`/api/admin/customers/${c.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not delete customer.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/invoices"
          className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to invoices
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">Customers</h1>
            <p className="mt-1 text-sm text-slate-400">
              Reusable billing details that prefill new invoices.
            </p>
          </div>
          <button type="button" onClick={openNew} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New customer
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      <div className="relative w-full sm:w-72">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          aria-hidden="true"
        />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search customers…"
          aria-label="Search customers"
          className="input pl-9"
        />
      </div>

      {loading ? (
        <div className="card text-sm text-slate-400">Loading customers…</div>
      ) : customers.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-14 text-center">
          <UserRound className="h-8 w-8 text-slate-600" aria-hidden="true" />
          <p className="font-medium text-white">No customers yet</p>
          <p className="text-sm text-slate-400">Add a customer to speed up future invoices.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800">
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-ink-900/70">
                <tr>
                  <th className="table-th">Customer</th>
                  <th className="table-th">Contact</th>
                  <th className="table-th">Email</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {customers.map((c) => (
                  <tr key={c.id} className="bg-ink-900/30 hover:bg-ink-900/60">
                    <td className="table-td">
                      <span className="font-medium text-white">{c.name}</span>
                      {c.company ? (
                        <span className="block text-xs text-slate-500">{c.company}</span>
                      ) : null}
                    </td>
                    <td className="table-td">{c.contactPerson || "—"}</td>
                    <td className="table-td">{c.email || "—"}</td>
                    <td className="table-td">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          c.active
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                            : "border-slate-700 bg-slate-800/60 text-slate-400"
                        }`}
                      >
                        {c.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="table-td">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="rounded-lg p-2 text-slate-400 hover:text-white"
                          aria-label={`Edit ${c.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void remove(c)}
                          disabled={busy === c.id}
                          className="rounded-lg p-2 text-slate-400 hover:text-red-300"
                          aria-label={`Delete ${c.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-700 bg-ink-900 p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="customer-modal-title" className="text-lg font-semibold text-white">
                {editingId ? "Edit customer" : "New customer"}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-white"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <Field id="c-name" label="Name" required>
                <input
                  id="c-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input"
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="c-company" label="Company">
                  <input
                    id="c-company"
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field id="c-contact" label="Contact person">
                  <input
                    id="c-contact"
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field id="c-email" label="Email">
                  <input
                    id="c-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field id="c-phone" label="Phone">
                  <input
                    id="c-phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input"
                  />
                </Field>
              </div>
              <Field id="c-address" label="Billing address">
                <textarea
                  id="c-address"
                  value={form.billingAddress}
                  onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
                  rows={2}
                  className="input"
                />
              </Field>
              <Field id="c-ref" label="Reference">
                <input
                  id="c-ref"
                  value={form.reference}
                  onChange={(e) => setForm({ ...form, reference: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="c-notes" label="Notes">
                <textarea
                  id="c-notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows={2}
                  className="input"
                />
              </Field>
              <Toggle
                id="c-active"
                label="Active"
                checked={form.active}
                onChange={(v) => setForm({ ...form, active: v })}
                hint="Inactive customers are hidden from the invoice form."
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={busy === "save"}
                className="btn-primary"
              >
                {busy === "save" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Save customer
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
