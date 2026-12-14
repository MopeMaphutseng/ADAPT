"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  Mail,
  Pencil,
  Receipt,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { api, apiGet, ClientError } from "@/lib/client";
import type { InvoiceDetail } from "@/lib/invoices/dto";
import {
  ErrorBanner,
  StatusBadge,
  fmtDate,
  fmtDateTime,
  money,
} from "@/components/admin/invoices/InvoiceBits";

function ActionButton({
  children,
  onClick,
  href,
  disabled,
  tone,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  tone?: "primary" | "danger";
}) {
  const cls =
    tone === "primary"
      ? "btn-primary !px-3 !py-1.5"
      : tone === "danger"
        ? "btn-secondary !border-red-500/40 !px-3 !py-1.5 !text-red-300 hover:!border-red-400"
        : "btn-secondary !px-3 !py-1.5";
  if (href) {
    return (
      <a href={href} className={cls}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

export function InvoiceDetailPage({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState("");
  const [payReference, setPayReference] = useState("");
  const [payNote, setPayNote] = useState("");

  const [mailOpen, setMailOpen] = useState(false);
  const [mailTo, setMailTo] = useState("");
  const [mailSubject, setMailSubject] = useState("");
  const [mailMessage, setMailMessage] = useState("");

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      const inv = await apiGet<InvoiceDetail>(`/api/admin/invoices/${invoiceId}`);
      setInvoice(inv);
      setMailTo((v) => v || inv.customer.email || "");
      setMailSubject((v) => v || `Invoice ${inv.number} from ${inv.business.name}`);
      setPayAmount((v) => v || (inv.totals.balanceCents / 100).toFixed(2));
    } catch (err) {
      setLoadError(err instanceof ClientError ? err.message : "Failed to load invoice.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId]);

  if (loading) {
    return <div className="card text-sm text-slate-400">Loading invoice…</div>;
  }

  if (loadError || !invoice) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={loadError || "Invoice not found."} />
        <Link href="/admin/invoices" className="btn-secondary w-fit">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to invoices
        </Link>
      </div>
    );
  }

  const inv = invoice;
  const pdfUrl = `/api/admin/invoices/${inv.id}/pdf`;
  const pdfDownloadUrl = `/api/admin/invoices/${inv.id}/pdf?download=1`;
  const receiptDownloadUrl = `/api/admin/invoices/${inv.id}/receipt?download=1`;
  const moneyFmt = (cents: number) => money(cents, inv.currency);
  const isDraft = inv.status === "DRAFT";
  const isCancelled = inv.status === "CANCELLED";
  const hasPayments = inv.payments.length > 0;

  async function statusAction(action: "mark_sent" | "cancel") {
    if (action === "cancel" && !confirm(`Cancel invoice ${inv.number}? The record stays visible but is voided.`)) {
      return;
    }
    setBusy(action);
    setError("");
    try {
      const updated = await api<InvoiceDetail>(`/api/admin/invoices/${inv.id}/status`, {
        method: "POST",
        body: { action },
      });
      setInvoice(updated);
      setNotice(action === "cancel" ? "Invoice cancelled." : "Invoice marked as sent.");
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Status change failed.");
    } finally {
      setBusy("");
    }
  }

  async function duplicate() {
    setBusy("duplicate");
    setError("");
    try {
      const copy = await api<InvoiceDetail>(`/api/admin/invoices/${inv.id}/duplicate`, {
        method: "POST",
      });
      router.push(`/admin/invoices/${copy.id}/edit`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not duplicate invoice.");
      setBusy("");
    }
  }

  async function remove() {
    if (!confirm(`Delete draft invoice ${inv.number}? This cannot be undone.`)) return;
    setBusy("delete");
    setError("");
    try {
      await api(`/api/admin/invoices/${inv.id}`, { method: "DELETE" });
      router.push("/admin/invoices");
      router.refresh();
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not delete invoice.");
      setBusy("");
    }
  }

  async function savePayment() {
    setBusy("payment");
    setError("");
    try {
      const updated = await api<InvoiceDetail>(`/api/admin/invoices/${inv.id}/payments`, {
        method: "POST",
        body: {
          amount: payAmount,
          paidAt: payDate,
          method: payMethod,
          reference: payReference,
          note: payNote,
        },
      });
      setInvoice(updated);
      setPayOpen(false);
      setPayMethod("");
      setPayReference("");
      setPayNote("");
      setNotice("Payment recorded.");
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not record payment.");
    } finally {
      setBusy("");
    }
  }

  async function removePayment(paymentId: string, amountCents: number) {
    if (!confirm(`Remove the ${moneyFmt(amountCents)} payment?`)) return;
    setBusy(`payment-${paymentId}`);
    setError("");
    try {
      const updated = await api<InvoiceDetail>(
        `/api/admin/invoices/${inv.id}/payments/${paymentId}`,
        { method: "DELETE" },
      );
      setInvoice(updated);
      setNotice("Payment removed.");
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not remove payment.");
    } finally {
      setBusy("");
    }
  }

  async function sendEmail() {
    setBusy("email");
    setError("");
    try {
      const updated = await api<InvoiceDetail>(`/api/admin/invoices/${inv.id}/send`, {
        method: "POST",
        body: { to: mailTo, subject: mailSubject, message: mailMessage },
      });
      setInvoice(updated);
      setMailOpen(false);
      setNotice(`Invoice emailed to ${mailTo}.`);
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not send the email.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/admin/invoices"
            className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to invoices
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-white">{inv.number}</h1>
            <StatusBadge status={inv.effectiveStatus} />
          </div>
          <p className="mt-1 text-sm text-slate-400">
            {inv.customer.company || inv.customer.name} · issued {fmtDate(inv.issueDate)} · due{" "}
            {fmtDate(inv.dueDate)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDraft ? (
            <>
              <ActionButton href={`/admin/invoices/${inv.id}/edit`}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit
              </ActionButton>
              <ActionButton onClick={() => void statusAction("mark_sent")} disabled={busy !== ""}>
                <Send className="h-4 w-4" aria-hidden="true" />
                Mark sent
              </ActionButton>
              <ActionButton onClick={() => void remove()} disabled={busy !== ""} tone="danger">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete
              </ActionButton>
            </>
          ) : null}

          {!isDraft && !isCancelled ? (
            <ActionButton onClick={() => void duplicate()} disabled={busy !== ""}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Duplicate
            </ActionButton>
          ) : null}

          {!isCancelled && !hasPayments && !isDraft ? (
            <ActionButton
              onClick={() => void statusAction("cancel")}
              disabled={busy !== ""}
              tone="danger"
            >
              <Ban className="h-4 w-4" aria-hidden="true" />
              Cancel
            </ActionButton>
          ) : null}

          {!isCancelled ? (
            <>
              <ActionButton href={pdfDownloadUrl}>
                <Download className="h-4 w-4" aria-hidden="true" />
                PDF
              </ActionButton>
              <ActionButton onClick={() => setMailOpen(true)} tone="primary">
                <Mail className="h-4 w-4" aria-hidden="true" />
                Email
              </ActionButton>
            </>
          ) : null}

          {inv.totals.amountPaidCents > 0 ? (
            <ActionButton href={receiptDownloadUrl}>
              <Receipt className="h-4 w-4" aria-hidden="true" />
              Receipt
            </ActionButton>
          ) : null}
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

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-ink-900/40">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <h2 className="text-sm font-semibold text-white">Invoice preview</h2>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-300 hover:text-accent-200"
              >
                Open in new tab
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            <iframe
              src={pdfUrl}
              title={`Invoice ${inv.number} preview`}
              className="h-[820px] w-full bg-white"
            />
          </div>
        </div>

        <div className="space-y-4">
          <section className="rounded-xl border border-slate-800 bg-ink-900/60 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Amounts
            </h2>
            <div className="mt-4 space-y-2 text-sm">
              <SummaryRow label="Subtotal" value={moneyFmt(inv.totals.subtotalCents)} />
              {inv.totals.discountTotalCents > 0 ? (
                <SummaryRow
                  label="Discounts"
                  value={`−${moneyFmt(inv.totals.discountTotalCents)}`}
                />
              ) : null}
              {inv.totals.chargesTotalCents > 0 ? (
                <SummaryRow label="Charges" value={moneyFmt(inv.totals.chargesTotalCents)} />
              ) : null}
              <SummaryRow label="Tax" value={moneyFmt(inv.totals.taxTotalCents)} />
              <div className="flex items-center justify-between rounded-lg bg-accent-500/10 px-3 py-2">
                <span className="font-medium text-accent-200">Total</span>
                <span className="text-base font-bold text-white">
                  {moneyFmt(inv.totals.totalCents)}
                </span>
              </div>
              {inv.totals.amountPaidCents > 0 ? (
                <SummaryRow label="Paid" value={moneyFmt(inv.totals.amountPaidCents)} />
              ) : null}
              <div className="flex items-center justify-between rounded-lg border border-slate-700 px-3 py-2">
                <span className="font-medium text-white">Balance due</span>
                <span
                  className={`text-base font-bold ${
                    inv.totals.balanceCents > 0 ? "text-amber-300" : "text-emerald-300"
                  }`}
                >
                  {moneyFmt(inv.totals.balanceCents)}
                </span>
              </div>
            </div>

            {!isDraft && !isCancelled && inv.totals.balanceCents > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setPayAmount((inv.totals.balanceCents / 100).toFixed(2));
                  setPayOpen(true);
                }}
                className="btn-primary mt-4 w-full"
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                Record payment
              </button>
            ) : null}
          </section>

          <section className="rounded-xl border border-slate-800 bg-ink-900/60 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Customer
            </h2>
            <div className="mt-3 space-y-1 text-sm">
              <p className="font-medium text-white">
                {inv.customer.company || inv.customer.name}
              </p>
              {inv.customer.company ? (
                <p className="text-slate-400">Attn: {inv.customer.name}</p>
              ) : null}
              {inv.customer.contactPerson ? (
                <p className="text-slate-400">{inv.customer.contactPerson}</p>
              ) : null}
              {inv.customer.email ? <p className="text-slate-400">{inv.customer.email}</p> : null}
              {inv.customer.phone ? <p className="text-slate-400">{inv.customer.phone}</p> : null}
              {inv.customer.billingAddress ? (
                <p className="whitespace-pre-line text-slate-400">
                  {inv.customer.billingAddress}
                </p>
              ) : null}
            </div>
          </section>

          <section className="rounded-xl border border-slate-800 bg-ink-900/60 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Payments
              </h2>
              {inv.totals.balanceCents > 0 && !isDraft && !isCancelled ? (
                <button
                  type="button"
                  onClick={() => setPayOpen(true)}
                  className="text-xs font-medium text-accent-300 hover:text-accent-200"
                >
                  Add
                </button>
              ) : null}
            </div>
            {inv.payments.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No payments recorded yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {inv.payments.map((p) => (
                  <li key={p.id} className="rounded-lg border border-slate-800 p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white">{moneyFmt(p.amountCents)}</span>
                      <span className="text-xs text-slate-500">{fmtDate(p.paidAt)}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {[p.method, p.reference].filter(Boolean).join(" · ") || "No reference"}
                    </p>
                    {p.note ? <p className="mt-1 text-xs text-slate-500">{p.note}</p> : null}
                    {!isCancelled ? (
                      <button
                        type="button"
                        onClick={() => void removePayment(p.id, p.amountCents)}
                        disabled={busy !== ""}
                        className="mt-2 text-xs font-medium text-red-300 hover:text-red-200"
                      >
                        {busy === `payment-${p.id}` ? "Removing…" : "Remove"}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-ink-900/60 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Activity
            </h2>
            {inv.events.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No activity recorded.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {inv.events.map((e) => (
                  <li key={e.id} className="border-l border-slate-700 pl-3">
                    <p className="text-sm text-slate-200">{e.detail ?? e.action}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {fmtDateTime(e.createdAt)}
                      {e.actorName ? ` · ${e.actorName}` : ""}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      {payOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-ink-900 p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="payment-title" className="text-lg font-semibold text-white">
                Record payment
              </h2>
              <button
                type="button"
                onClick={() => setPayOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-white"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Outstanding balance: {moneyFmt(inv.totals.balanceCents)}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="payAmount" className="label">
                  Amount ({inv.currency})
                </label>
                <input
                  id="payAmount"
                  inputMode="decimal"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="payDate" className="label">
                  Date received
                </label>
                <input
                  id="payDate"
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="input"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="payMethod" className="label">
                    Method
                  </label>
                  <input
                    id="payMethod"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    placeholder="EFT, cash, card…"
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="payReference" className="label">
                    Reference
                  </label>
                  <input
                    id="payReference"
                    value={payReference}
                    onChange={(e) => setPayReference(e.target.value)}
                    className="input"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="payNote" className="label">
                  Note
                </label>
                <input
                  id="payNote"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="input"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPayOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void savePayment()}
                disabled={busy === "payment"}
                className="btn-primary"
              >
                {busy === "payment" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                )}
                Save payment
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {mailOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="email-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-ink-900 p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="email-title" className="text-lg font-semibold text-white">
                Email invoice
              </h2>
              <button
                type="button"
                onClick={() => setMailOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-white"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              The PDF invoice will be attached. Sending marks the invoice as sent.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="mailTo" className="label">
                  To
                </label>
                <input
                  id="mailTo"
                  type="email"
                  value={mailTo}
                  onChange={(e) => setMailTo(e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="mailSubject" className="label">
                  Subject
                </label>
                <input
                  id="mailSubject"
                  value={mailSubject}
                  onChange={(e) => setMailSubject(e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="mailMessage" className="label">
                  Message
                </label>
                <textarea
                  id="mailMessage"
                  value={mailMessage}
                  onChange={(e) => setMailMessage(e.target.value)}
                  rows={5}
                  className="input"
                  placeholder={`Please find attached invoice ${inv.number}.`}
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setMailOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void sendEmail()}
                disabled={busy === "email"}
                className="btn-primary"
              >
                {busy === "email" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                Send invoice
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="text-slate-200">{value}</span>
    </div>
  );
}
