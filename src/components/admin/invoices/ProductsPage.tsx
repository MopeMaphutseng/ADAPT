"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Package, Pencil, Plus, Search, Trash2, Loader2, X } from "lucide-react";
import { api, apiGet, ClientError } from "@/lib/client";
import { Field, Toggle } from "@/components/admin/fields";
import { ErrorBanner } from "@/components/admin/invoices/InvoiceBits";
import type { ProductDto } from "@/lib/invoices/dto";

interface FormState {
  name: string;
  description: string;
  sku: string;
  unitPrice: string;
  category: string;
  active: boolean;
}

const empty: FormState = {
  name: "",
  description: "",
  sku: "",
  unitPrice: "0.00",
  category: "",
  active: true,
};

export function ProductsPage() {
  const [products, setProducts] = useState<ProductDto[]>([]);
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
      setProducts(await apiGet<ProductDto[]>("/api/admin/products", { q: debouncedQ }));
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Failed to load products.");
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

  function openEdit(p: ProductDto) {
    setEditingId(p.id);
    setForm({
      name: p.name,
      description: p.description ?? "",
      sku: p.sku ?? "",
      unitPrice: p.unitPrice,
      category: p.category ?? "",
      active: p.active,
    });
    setError("");
    setOpen(true);
  }

  async function save() {
    setBusy("save");
    setError("");
    try {
      if (editingId) {
        await api(`/api/admin/products/${editingId}`, { method: "PUT", body: form });
      } else {
        await api("/api/admin/products", { method: "POST", body: form });
      }
      setOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not save product.");
    } finally {
      setBusy("");
    }
  }

  async function remove(p: ProductDto) {
    if (!confirm(`Delete ${p.name}? Products used on invoices must be deactivated instead.`)) {
      return;
    }
    setBusy(p.id);
    setError("");
    try {
      await api(`/api/admin/products/${p.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not delete product.");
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
            <h1 className="text-2xl font-semibold tracking-tight text-white">Products &amp; services</h1>
            <p className="mt-1 text-sm text-slate-400">
              A reusable catalogue that fills line item details in one click.
            </p>
          </div>
          <button type="button" onClick={openNew} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New product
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
          placeholder="Search products…"
          aria-label="Search products"
          className="input pl-9"
        />
      </div>

      {loading ? (
        <div className="card text-sm text-slate-400">Loading products…</div>
      ) : products.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-14 text-center">
          <Package className="h-8 w-8 text-slate-600" aria-hidden="true" />
          <p className="font-medium text-white">No products yet</p>
          <p className="text-sm text-slate-400">
            Add a product or service to reuse its details on invoices.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800">
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[720px] text-left">
              <thead className="bg-ink-900/70">
                <tr>
                  <th className="table-th">Name</th>
                  <th className="table-th">Category</th>
                  <th className="table-th">SKU</th>
                  <th className="table-th text-right">Unit price</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {products.map((p) => (
                  <tr key={p.id} className="bg-ink-900/30 hover:bg-ink-900/60">
                    <td className="table-td">
                      <span className="font-medium text-white">{p.name}</span>
                      {p.description ? (
                        <span className="block max-w-xs truncate text-xs text-slate-500">
                          {p.description}
                        </span>
                      ) : null}
                    </td>
                    <td className="table-td">{p.category || "—"}</td>
                    <td className="table-td">{p.sku || "—"}</td>
                    <td className="table-td text-right">{p.unitPrice}</td>
                    <td className="table-td">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          p.active
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                            : "border-slate-700 bg-slate-800/60 text-slate-400"
                        }`}
                      >
                        {p.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="table-td">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="rounded-lg p-2 text-slate-400 hover:text-white"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void remove(p)}
                          disabled={busy === p.id}
                          className="rounded-lg p-2 text-slate-400 hover:text-red-300"
                          aria-label={`Delete ${p.name}`}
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
          aria-labelledby="product-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-700 bg-ink-900 p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="product-modal-title" className="text-lg font-semibold text-white">
                {editingId ? "Edit product" : "New product"}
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
              <Field id="p-name" label="Name" required>
                <input
                  id="p-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="p-desc" label="Description">
                <textarea
                  id="p-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  className="input"
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="p-price" label="Unit price" required>
                  <input
                    id="p-price"
                    inputMode="decimal"
                    value={form.unitPrice}
                    onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field id="p-category" label="Category">
                  <input
                    id="p-category"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field id="p-sku" label="SKU">
                  <input
                    id="p-sku"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="input"
                  />
                </Field>
              </div>
              <Toggle
                id="p-active"
                label="Active"
                checked={form.active}
                onChange={(v) => setForm({ ...form, active: v })}
                hint="Inactive products are hidden from the invoice form."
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
                Save product
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
