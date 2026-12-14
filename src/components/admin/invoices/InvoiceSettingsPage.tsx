"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ImagePlus, Loader2, Save, Trash2 } from "lucide-react";
import { api, apiGet, ClientError } from "@/lib/client";
import { Field } from "@/components/admin/fields";
import { ErrorBanner } from "@/components/admin/invoices/InvoiceBits";
import { buildPaymentDetails } from "@/lib/invoices/payment-details";
import type { InvoiceProfileDto } from "@/lib/invoices/dto";

type FormState = {
  name: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  registrationNumber: string;
  taxId: string;
  logoUrl: string;
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankBranch: string;
  bankSwift: string;
  mobileMoney: string;
  paymentReference: string;
  paymentNotes: string;
  defaultCurrency: string;
  defaultPaymentTerms: string;
  defaultTaxRate: string;
  defaultNotes: string;
  defaultTerms: string;
  defaultWarranty: string;
  defaultDeliveryInfo: string;
};

const empty: FormState = {
  name: "",
  address: "",
  email: "",
  phone: "",
  website: "",
  registrationNumber: "",
  taxId: "",
  logoUrl: "",
  bankName: "",
  bankAccountName: "",
  bankAccountNumber: "",
  bankBranch: "",
  bankSwift: "",
  mobileMoney: "",
  paymentReference: "",
  paymentNotes: "",
  defaultCurrency: "LSL",
  defaultPaymentTerms: "Net 14",
  defaultTaxRate: "0",
  defaultNotes: "",
  defaultTerms: "",
  defaultWarranty: "",
  defaultDeliveryInfo: "",
};

function toForm(p: InvoiceProfileDto): FormState {
  return {
    ...p,
    address: p.address ?? "",
    email: p.email ?? "",
    phone: p.phone ?? "",
    website: p.website ?? "",
    registrationNumber: p.registrationNumber ?? "",
    taxId: p.taxId ?? "",
    logoUrl: p.logoUrl ?? "",
    bankName: p.bankName ?? "",
    bankAccountName: p.bankAccountName ?? "",
    bankAccountNumber: p.bankAccountNumber ?? "",
    bankBranch: p.bankBranch ?? "",
    bankSwift: p.bankSwift ?? "",
    mobileMoney: p.mobileMoney ?? "",
    paymentReference: p.paymentReference ?? "",
    paymentNotes: p.paymentNotes ?? "",
    defaultPaymentTerms: p.defaultPaymentTerms ?? "",
    defaultTaxRate: p.defaultTaxRate,
    defaultNotes: p.defaultNotes ?? "",
    defaultTerms: p.defaultTerms ?? "",
    defaultWarranty: p.defaultWarranty ?? "",
    defaultDeliveryInfo: p.defaultDeliveryInfo ?? "",
  };
}

export function InvoiceSettingsPage() {
  const [form, setForm] = useState<FormState>(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    apiGet<InvoiceProfileDto>("/api/admin/invoice-profile")
      .then((p) => {
        if (active) setForm(toForm(p));
      })
      .catch((err) => {
        if (active) setError(err instanceof ClientError ? err.message : "Failed to load settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const p = await api<InvoiceProfileDto>("/api/admin/invoice-profile", {
        method: "PUT",
        body: form,
      });
      setForm(toForm(p));
      setNotice("Business profile saved.");
    } catch (err) {
      if (err instanceof ClientError) {
        setError(err.message);
      } else {
        setError("Could not save the business profile.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function uploadLogo(file: File) {
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const p = await api<InvoiceProfileDto>("/api/admin/invoice-profile/logo", { formData: fd });
      setForm((f) => ({ ...f, logoUrl: p.logoUrl ?? "" }));
      setNotice("Logo uploaded.");
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not upload the logo.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeLogo() {
    if (!confirm("Remove the invoice logo?")) return;
    setUploading(true);
    setError("");
    try {
      const p = await api<InvoiceProfileDto>("/api/admin/invoice-profile/logo", {
        method: "DELETE",
      });
      setForm((f) => ({ ...f, logoUrl: p.logoUrl ?? "" }));
      setNotice("Logo removed.");
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not remove the logo.");
    } finally {
      setUploading(false);
    }
  }

  if (loading) {
    return <div className="card text-sm text-slate-400">Loading settings…</div>;
  }

  const paymentPreview = buildPaymentDetails({
    bankName: form.bankName,
    bankAccountName: form.bankAccountName,
    bankAccountNumber: form.bankAccountNumber,
    bankBranch: form.bankBranch,
    bankSwift: form.bankSwift,
    mobileMoney: form.mobileMoney,
    paymentReference: form.paymentReference,
    paymentNotes: form.paymentNotes,
  });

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
            <h1 className="text-2xl font-semibold tracking-tight text-white">Invoice settings</h1>
            <p className="mt-1 text-sm text-slate-400">
              Business identity, payment details and default terms applied to new invoices.
            </p>
          </div>
          <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary">
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {saving ? "Saving…" : "Save settings"}
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {notice ? (
        <p
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200"
        >
          {notice}
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <section className="card space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Business identity
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="biz-name" label="Business name" required>
                <input
                  id="biz-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="biz-email" label="Email">
                <input
                  id="biz-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="biz-phone" label="Phone">
                <input
                  id="biz-phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="biz-website" label="Website">
                <input
                  id="biz-website"
                  value={form.website}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="biz-reg" label="Registration number">
                <input
                  id="biz-reg"
                  value={form.registrationNumber}
                  onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="biz-tax" label="Tax / VAT ID">
                <input
                  id="biz-tax"
                  value={form.taxId}
                  onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                  className="input"
                />
              </Field>
            </div>
            <Field id="biz-address" label="Address">
              <textarea
                id="biz-address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                rows={2}
                className="input"
              />
            </Field>
          </section>

          <section className="card space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Invoice logo
            </h2>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-slate-700 bg-ink-950/60">
                {form.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.logoUrl}
                    alt="Invoice logo preview"
                    className="max-h-16 max-w-16 object-contain"
                  />
                ) : (
                  <ImagePlus className="h-7 w-7 text-slate-600" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="btn-secondary !px-3 !py-1.5"
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {form.logoUrl ? "Replace logo" : "Upload logo"}
                  </button>
                  {form.logoUrl ? (
                    <button
                      type="button"
                      onClick={() => void removeLogo()}
                      disabled={uploading}
                      className="btn-secondary !border-red-500/40 !px-3 !py-1.5 !text-red-300"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Remove
                    </button>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500">
                  PNG, JPEG, WebP, AVIF or GIF up to 8 MB. A wide transparent PNG works best.
                </p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadLogo(file);
                }}
              />
            </div>
            <Field id="biz-logo-url" label="Or use a hosted logo URL" hint="Leave blank if you uploaded a file above.">
              <input
                id="biz-logo-url"
                value={form.logoUrl}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                className="input"
                placeholder="https://…"
              />
            </Field>
          </section>

          <section className="card space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Payment details
            </h2>
            <p className="text-xs text-slate-500">
              Stored on your profile and shown on invoices that do not have their own payment
              instructions. Nothing is invented — leave fields blank if not applicable.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="bank-name" label="Bank name">
                <input
                  id="bank-name"
                  value={form.bankName}
                  onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="bank-account-name" label="Account name">
                <input
                  id="bank-account-name"
                  value={form.bankAccountName}
                  onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="bank-account-number" label="Account number">
                <input
                  id="bank-account-number"
                  value={form.bankAccountNumber}
                  onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="bank-branch" label="Branch">
                <input
                  id="bank-branch"
                  value={form.bankBranch}
                  onChange={(e) => setForm({ ...form, bankBranch: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="bank-swift" label="SWIFT / BIC">
                <input
                  id="bank-swift"
                  value={form.bankSwift}
                  onChange={(e) => setForm({ ...form, bankSwift: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="bank-mobile" label="Mobile money">
                <input
                  id="bank-mobile"
                  value={form.mobileMoney}
                  onChange={(e) => setForm({ ...form, mobileMoney: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="bank-ref" label="Payment reference">
                <input
                  id="bank-ref"
                  value={form.paymentReference}
                  onChange={(e) => setForm({ ...form, paymentReference: e.target.value })}
                  className="input"
                />
              </Field>
            </div>
            <Field id="bank-notes" label="Payment notes">
              <textarea
                id="bank-notes"
                value={form.paymentNotes}
                onChange={(e) => setForm({ ...form, paymentNotes: e.target.value })}
                rows={2}
                className="input"
              />
            </Field>
          </section>

          <section className="card space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Defaults for new invoices
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="def-currency" label="Currency">
                <input
                  id="def-currency"
                  value={form.defaultCurrency}
                  onChange={(e) =>
                    setForm({ ...form, defaultCurrency: e.target.value.toUpperCase() })
                  }
                  maxLength={3}
                  className="input uppercase"
                />
              </Field>
              <Field id="def-terms" label="Payment terms">
                <input
                  id="def-terms"
                  value={form.defaultPaymentTerms}
                  onChange={(e) => setForm({ ...form, defaultPaymentTerms: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="def-tax" label="Default tax %">
                <input
                  id="def-tax"
                  inputMode="decimal"
                  value={form.defaultTaxRate}
                  onChange={(e) => setForm({ ...form, defaultTaxRate: e.target.value })}
                  className="input"
                />
              </Field>
            </div>
            <Field id="def-notes" label="Default notes">
              <textarea
                id="def-notes"
                value={form.defaultNotes}
                onChange={(e) => setForm({ ...form, defaultNotes: e.target.value })}
                rows={2}
                className="input"
              />
            </Field>
            <Field id="def-terms-text" label="Default terms & conditions">
              <textarea
                id="def-terms-text"
                value={form.defaultTerms}
                onChange={(e) => setForm({ ...form, defaultTerms: e.target.value })}
                rows={2}
                className="input"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="def-warranty" label="Default warranty">
                <textarea
                  id="def-warranty"
                  value={form.defaultWarranty}
                  onChange={(e) => setForm({ ...form, defaultWarranty: e.target.value })}
                  rows={2}
                  className="input"
                />
              </Field>
              <Field id="def-delivery" label="Default delivery info">
                <textarea
                  id="def-delivery"
                  value={form.defaultDeliveryInfo}
                  onChange={(e) => setForm({ ...form, defaultDeliveryInfo: e.target.value })}
                  rows={2}
                  className="input"
                />
              </Field>
            </div>
          </section>

          <div className="flex justify-end">
            <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary">
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              {saving ? "Saving…" : "Save settings"}
            </button>
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <div className="rounded-xl border border-slate-800 bg-ink-900/60 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Payment block preview
            </h2>
            <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-300">
              {paymentPreview || "Add bank or mobile money details to show them here."}
            </pre>
          </div>
          <p className="px-1 text-xs text-slate-500">
            These details appear on the PDF and in invoice emails. Bank details are never guessed
            or auto-filled from third parties.
          </p>
        </aside>
      </div>
    </div>
  );
}
