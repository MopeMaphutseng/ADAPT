"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, Save, Loader2 } from "lucide-react";
import { api, apiGet, ClientError } from "@/lib/client";
import { Field, Toggle } from "@/components/admin/fields";
import { ErrorBanner, money } from "@/components/admin/invoices/InvoiceBits";
import { calculateInvoice } from "@/lib/invoices/calc";
import { toCents, toMilli } from "@/lib/invoices/money";
import { buildPaymentDetails } from "@/lib/invoices/payment-details";
import type {
  CustomerDto,
  InvoiceDetail,
  InvoiceProfileDto,
  ProductDto,
} from "@/lib/invoices/dto";

type DiscountType = "NONE" | "PERCENT" | "FIXED";
type ChargeType = "FIXED" | "PERCENT";

interface ItemRow {
  key: string;
  productId: string;
  description: string;
  quantity: string;
  unitPrice: string;
  discountType: DiscountType;
  discountValue: string;
  taxRate: string;
}

interface ChargeRow {
  key: string;
  label: string;
  type: ChargeType;
  value: string;
  taxable: boolean;
  taxRate: string;
}

interface CustomerFields {
  name: string;
  company: string;
  contactPerson: string;
  email: string;
  phone: string;
  billingAddress: string;
  reference: string;
}

const uid = () => {
  try {
    return globalThis.crypto?.randomUUID?.() ?? `k-${Date.now()}-${Math.random()}`;
  } catch {
    return `k-${Date.now()}-${Math.random()}`;
  }
};

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function termsDays(terms: string | null | undefined): number {
  const m = /\d+/.exec(terms ?? "");
  const n = m ? Number(m[0]) : NaN;
  return Number.isFinite(n) && n > 0 && n <= 365 ? n : 14;
}

function emptyItem(taxRate: string): ItemRow {
  return {
    key: uid(),
    productId: "",
    description: "",
    quantity: "1",
    unitPrice: "0.00",
    discountType: "NONE",
    discountValue: "0",
    taxRate,
  };
}

function emptyCustomer(): CustomerFields {
  return {
    name: "",
    company: "",
    contactPerson: "",
    email: "",
    phone: "",
    billingAddress: "",
    reference: "",
  };
}

export function InvoiceForm({ invoiceId }: { invoiceId?: string }) {
  const router = useRouter();
  const editing = Boolean(invoiceId);

  const [loading, setLoading] = useState(true);
  const [notEditable, setNotEditable] = useState<InvoiceDetail | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<string[]>([]);

  const [profile, setProfile] = useState<InvoiceProfileDto | null>(null);
  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);

  const [customerId, setCustomerId] = useState("");
  const [customer, setCustomer] = useState<CustomerFields>(emptyCustomer());
  const [currency, setCurrency] = useState("LSL");
  const [issueDate, setIssueDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(addDays(todayISO(), 14));
  const [paymentTerms, setPaymentTerms] = useState("");
  const [customerRef, setCustomerRef] = useState("");
  const [poNumber, setPoNumber] = useState("");
  const [items, setItems] = useState<ItemRow[]>([emptyItem("0")]);
  const [charges, setCharges] = useState<ChargeRow[]>([]);
  const [notes, setNotes] = useState("");
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [terms, setTerms] = useState("");
  const [warranty, setWarranty] = useState("");
  const [deliveryInfo, setDeliveryInfo] = useState("");
  const [idempotencyKey] = useState(() => uid());

  const totals = useMemo(
    () => calculateInvoice(items, charges, 0).totals,
    [items, charges],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [p, c, pr] = await Promise.all([
          apiGet<InvoiceProfileDto>("/api/admin/invoice-profile"),
          apiGet<CustomerDto[]>("/api/admin/customers", { active: true }),
          apiGet<ProductDto[]>("/api/admin/products", { active: true }),
        ]);
        if (!active) return;
        setProfile(p);
        setCustomers(c);
        setProducts(pr);

        if (invoiceId) {
          const inv = await apiGet<InvoiceDetail>(`/api/admin/invoices/${invoiceId}`);
          if (!active) return;
          if (inv.status !== "DRAFT") {
            setNotEditable(inv);
          } else {
            setCustomerId(inv.customerId ?? "");
            setCustomer({
              name: inv.customer.name,
              company: inv.customer.company ?? "",
              contactPerson: inv.customer.contactPerson ?? "",
              email: inv.customer.email ?? "",
              phone: inv.customer.phone ?? "",
              billingAddress: inv.customer.billingAddress ?? "",
              reference: inv.customer.reference ?? "",
            });
            setCurrency(inv.currency);
            setIssueDate(inv.issueDate);
            setDueDate(inv.dueDate);
            setPaymentTerms(inv.paymentTerms ?? "");
            setCustomerRef(inv.customerRef ?? "");
            setPoNumber(inv.poNumber ?? "");
            setItems(
              inv.items.map((i) => ({
                key: uid(),
                productId: i.productId ?? "",
                description: i.description,
                quantity: i.quantity,
                unitPrice: i.unitPrice,
                discountType: i.discountType,
                discountValue: i.discountValue,
                taxRate: i.taxRate,
              })),
            );
            setCharges(
              inv.charges.map((c) => ({
                key: uid(),
                label: c.label,
                type: c.type,
                value: c.value,
                taxable: c.taxable,
                taxRate: c.taxRate,
              })),
            );
            setNotes(inv.notes ?? "");
            setPaymentInstructions(inv.paymentInstructions ?? "");
            setTerms(inv.terms ?? "");
            setWarranty(inv.warranty ?? "");
            setDeliveryInfo(inv.deliveryInfo ?? "");
          }
        } else {
          const tax = p.defaultTaxRate || "0";
          setCurrency(p.defaultCurrency || "LSL");
          setPaymentTerms(p.defaultPaymentTerms ?? "");
          setNotes(p.defaultNotes ?? "");
          setTerms(p.defaultTerms ?? "");
          setWarranty(p.defaultWarranty ?? "");
          setDeliveryInfo(p.defaultDeliveryInfo ?? "");
          setPaymentInstructions(buildPaymentDetails(p));
          const issue = todayISO();
          setIssueDate(issue);
          setDueDate(addDays(issue, termsDays(p.defaultPaymentTerms)));
          setItems([emptyItem(tax)]);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof ClientError ? err.message : "Failed to load invoice data.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [invoiceId]);

  function updateItem(key: string, patch: Partial<ItemRow>) {
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function updateCharge(key: string, patch: Partial<ChargeRow>) {
    setCharges((list) => list.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  }

  function selectCustomer(id: string) {
    setCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (!c) return;
    setCustomer({
      name: c.name,
      company: c.company ?? "",
      contactPerson: c.contactPerson ?? "",
      email: c.email ?? "",
      phone: c.phone ?? "",
      billingAddress: c.billingAddress ?? "",
      reference: c.reference ?? "",
    });
  }

  function selectProduct(key: string, productId: string) {
    const p = products.find((x) => x.id === productId);
    if (!p) {
      updateItem(key, { productId: "" });
      return;
    }
    updateItem(key, {
      productId,
      description: p.description ? `${p.name} — ${p.description}` : p.name,
      unitPrice: p.unitPrice,
    });
  }

  async function save() {
    setError("");
    setIssues([]);

    const usedItems = items.filter(
      (i) =>
        i.description.trim() !== "" || toCents(i.unitPrice) > 0 || toMilli(i.quantity) > 0,
    );
    if (usedItems.length === 0) {
      setError("Add at least one line item before saving.");
      return;
    }
    if (!customer.name.trim()) {
      setError("Enter the customer name.");
      return;
    }

    const payload = {
      idempotencyKey: editing ? undefined : idempotencyKey,
      currency,
      issueDate,
      dueDate,
      paymentTerms,
      customerId: customerId || null,
      customer,
      customerRef,
      poNumber,
      items: usedItems.map((i) => ({
        productId: i.productId || null,
        description: i.description,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        discountType: i.discountType,
        discountValue: i.discountValue,
        taxRate: i.taxRate,
      })),
      charges: charges
        .filter((c) => c.label.trim() !== "" || toCents(c.value) > 0)
        .map((c) => ({
          label: c.label,
          type: c.type,
          value: c.value,
          taxable: c.taxable,
          taxRate: c.taxRate,
        })),
      notes,
      paymentInstructions,
      terms,
      warranty,
      deliveryInfo,
    };

    setSaving(true);
    try {
      const saved = editing
        ? await api<InvoiceDetail>(`/api/admin/invoices/${invoiceId}`, {
            method: "PUT",
            body: payload,
          })
        : await api<InvoiceDetail>("/api/admin/invoices", { method: "POST", body: payload });
      router.push(`/admin/invoices/${saved.id}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ClientError) {
        setError(err.message);
        if (Array.isArray(err.issues)) {
          setIssues(
            err.issues
              .map((issue) =>
                typeof issue === "object" && issue && "message" in issue
                  ? String((issue as { message: unknown }).message)
                  : "",
              )
              .filter(Boolean)
              .slice(0, 8),
          );
        }
      } else {
        setError("Could not save the invoice.");
      }
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="card text-sm text-slate-400">Loading invoice…</div>;
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={loadError} />
        <Link href="/admin/invoices" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to invoices
        </Link>
      </div>
    );
  }

  if (notEditable) {
    return (
      <div className="card space-y-3">
        <p className="font-medium text-white">This invoice can no longer be edited.</p>
        <p className="text-sm text-slate-400">
          Invoice {notEditable.number} is marked {notEditable.status.toLowerCase()}.
          Issued invoices are locked to preserve the financial record — duplicate it to make a
          revision, or cancel it and create a new invoice.
        </p>
        <Link href={`/admin/invoices/${notEditable.id}`} className="btn-secondary w-fit">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          View invoice
        </Link>
      </div>
    );
  }

  const cur = currency || "LSL";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={editing ? `/admin/invoices/${invoiceId}` : "/admin/invoices"}
            className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {editing ? "Back to invoice" : "Back to invoices"}
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
            {editing ? "Edit draft invoice" : "New invoice"}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Saved as a draft first. Issue it only when you are ready to send it.
          </p>
        </div>
        <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary">
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          {saving ? "Saving…" : "Save draft"}
        </button>
      </div>

      <ErrorBanner message={error} />
      {issues.length > 0 ? (
        <ul className="list-inside list-disc space-y-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          {issues.map((issue, i) => (
            <li key={i}>{issue}</li>
          ))}
        </ul>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <section className="card space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Customer
            </h2>

            <Field id="savedCustomer" label="Saved customer" hint="Select to prefill, or type a new customer below.">
              <select
                id="savedCustomer"
                value={customerId}
                onChange={(e) => selectCustomer(e.target.value)}
                className="input"
              >
                <option value="">— New / one-off customer —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company ? `${c.company} — ${c.name}` : c.name}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="customerName" label="Customer name" required>
                <input
                  id="customerName"
                  value={customer.name}
                  onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                  className="input"
                  placeholder="Contact person or client name"
                />
              </Field>
              <Field id="customerCompany" label="Company">
                <input
                  id="customerCompany"
                  value={customer.company}
                  onChange={(e) => setCustomer({ ...customer, company: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="customerContact" label="Contact person">
                <input
                  id="customerContact"
                  value={customer.contactPerson}
                  onChange={(e) => setCustomer({ ...customer, contactPerson: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="customerEmail" label="Email">
                <input
                  id="customerEmail"
                  type="email"
                  value={customer.email}
                  onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="customerPhone" label="Phone">
                <input
                  id="customerPhone"
                  value={customer.phone}
                  onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                  className="input"
                />
              </Field>
              <Field id="customerReference" label="Customer reference">
                <input
                  id="customerReference"
                  value={customer.reference}
                  onChange={(e) => setCustomer({ ...customer, reference: e.target.value })}
                  className="input"
                />
              </Field>
            </div>
            <Field id="customerAddress" label="Billing address">
              <textarea
                id="customerAddress"
                value={customer.billingAddress}
                onChange={(e) => setCustomer({ ...customer, billingAddress: e.target.value })}
                rows={2}
                className="input"
              />
            </Field>
          </section>

          <section className="card space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Invoice details
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field id="currency" label="Currency" required>
                <input
                  id="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  maxLength={3}
                  className="input uppercase"
                />
              </Field>
              <Field id="issueDate" label="Issue date" required>
                <input
                  id="issueDate"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="input"
                />
              </Field>
              <Field id="dueDate" label="Due date" required>
                <input
                  id="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="input"
                />
              </Field>
              <Field id="paymentTerms" label="Payment terms">
                <input
                  id="paymentTerms"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className="input"
                  placeholder="e.g. Net 14"
                />
              </Field>
              <Field id="customerRef" label="Reference">
                <input
                  id="customerRef"
                  value={customerRef}
                  onChange={(e) => setCustomerRef(e.target.value)}
                  className="input"
                />
              </Field>
              <Field id="poNumber" label="PO number">
                <input
                  id="poNumber"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  className="input"
                />
              </Field>
            </div>
          </section>

          <section className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Line items
              </h2>
              <button
                type="button"
                onClick={() => setItems((l) => [...l, emptyItem(profile?.defaultTaxRate ?? "0")])}
                className="btn-secondary !px-3 !py-1.5"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add item
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, index) => {
                const line = calculateInvoice([item], [], 0).items[0];
                return (
                  <div key={item.key} className="rounded-lg border border-slate-800 bg-ink-950/40 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">Item {index + 1}</span>
                      {items.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setItems((l) => l.filter((x) => x.key !== item.key))}
                          className="rounded p-1 text-slate-500 hover:text-red-300"
                          aria-label={`Remove item ${index + 1}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      <Field id={`product-${item.key}`} label="Product (optional)">
                        <select
                          id={`product-${item.key}`}
                          value={item.productId}
                          onChange={(e) => selectProduct(item.key, e.target.value)}
                          className="input"
                        >
                          <option value="">— Custom line —</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field id={`desc-${item.key}`} label="Description" required>
                        <input
                          id={`desc-${item.key}`}
                          value={item.description}
                          onChange={(e) => updateItem(item.key, { description: e.target.value })}
                          className="input"
                        />
                      </Field>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      <Field id={`qty-${item.key}`} label="Qty">
                        <input
                          id={`qty-${item.key}`}
                          inputMode="decimal"
                          value={item.quantity}
                          onChange={(e) => updateItem(item.key, { quantity: e.target.value })}
                          className="input"
                        />
                      </Field>
                      <Field id={`price-${item.key}`} label="Unit price">
                        <input
                          id={`price-${item.key}`}
                          inputMode="decimal"
                          value={item.unitPrice}
                          onChange={(e) => updateItem(item.key, { unitPrice: e.target.value })}
                          className="input"
                        />
                      </Field>
                      <Field id={`dtype-${item.key}`} label="Discount">
                        <select
                          id={`dtype-${item.key}`}
                          value={item.discountType}
                          onChange={(e) =>
                            updateItem(item.key, {
                              discountType: e.target.value as DiscountType,
                            })
                          }
                          className="input"
                        >
                          <option value="NONE">None</option>
                          <option value="PERCENT">Percent</option>
                          <option value="FIXED">Fixed</option>
                        </select>
                      </Field>
                      <Field id={`dval-${item.key}`} label="Discount value">
                        <input
                          id={`dval-${item.key}`}
                          inputMode="decimal"
                          value={item.discountValue}
                          onChange={(e) => updateItem(item.key, { discountValue: e.target.value })}
                          disabled={item.discountType === "NONE"}
                          className="input disabled:opacity-40"
                        />
                      </Field>
                      <Field id={`tax-${item.key}`} label="Tax %">
                        <input
                          id={`tax-${item.key}`}
                          inputMode="decimal"
                          value={item.taxRate}
                          onChange={(e) => updateItem(item.key, { taxRate: e.target.value })}
                          className="input"
                        />
                      </Field>
                      <div className="flex flex-col justify-end">
                        <span className="label">Line total</span>
                        <p className="py-2 text-right text-sm font-semibold text-white">
                          {money(line.lineTotal, cur)}
                        </p>
                        {line.lineDiscount > 0 ? (
                          <p className="text-right text-xs text-amber-300">
                            −{money(line.lineDiscount, cur)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Additional charges
              </h2>
              <button
                type="button"
                onClick={() =>
                  setCharges((l) => [
                    ...l,
                    {
                      key: uid(),
                      label: "",
                      type: "FIXED",
                      value: "0",
                      taxable: false,
                      taxRate: "0",
                    },
                  ])
                }
                className="btn-secondary !px-3 !py-1.5"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add charge
              </button>
            </div>

            {charges.length === 0 ? (
              <p className="text-sm text-slate-500">
                Optional extras such as delivery, setup or a percentage surcharge.
              </p>
            ) : (
              <div className="space-y-3">
                {charges.map((charge) => (
                  <div
                    key={charge.key}
                    className="rounded-lg border border-slate-800 bg-ink-950/40 p-3"
                  >
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      <Field id={`clabel-${charge.key}`} label="Label">
                        <input
                          id={`clabel-${charge.key}`}
                          value={charge.label}
                          onChange={(e) => updateCharge(charge.key, { label: e.target.value })}
                          className="input"
                        />
                      </Field>
                      <Field id={`ctype-${charge.key}`} label="Type">
                        <select
                          id={`ctype-${charge.key}`}
                          value={charge.type}
                          onChange={(e) =>
                            updateCharge(charge.key, { type: e.target.value as ChargeType })
                          }
                          className="input"
                        >
                          <option value="FIXED">Fixed</option>
                          <option value="PERCENT">Percent</option>
                        </select>
                      </Field>
                      <Field id={`cval-${charge.key}`} label="Value">
                        <input
                          id={`cval-${charge.key}`}
                          inputMode="decimal"
                          value={charge.value}
                          onChange={(e) => updateCharge(charge.key, { value: e.target.value })}
                          className="input"
                        />
                      </Field>
                      <Field id={`ctax-${charge.key}`} label="Tax %">
                        <input
                          id={`ctax-${charge.key}`}
                          inputMode="decimal"
                          value={charge.taxRate}
                          onChange={(e) => updateCharge(charge.key, { taxRate: e.target.value })}
                          disabled={!charge.taxable}
                          className="input disabled:opacity-40"
                        />
                      </Field>
                      <div className="flex items-end justify-between gap-2">
                        <Toggle
                          id={`ctaxable-${charge.key}`}
                          label="Taxable"
                          checked={charge.taxable}
                          onChange={(v) => updateCharge(charge.key, { taxable: v })}
                        />
                        <button
                          type="button"
                          onClick={() => setCharges((l) => l.filter((c) => c.key !== charge.key))}
                          className="mb-1 rounded p-2 text-slate-500 hover:text-red-300"
                          aria-label="Remove charge"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Notes and terms
            </h2>
            <Field id="notes" label="Notes shown on the invoice">
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="input"
              />
            </Field>
            <Field id="paymentInstructions" label="Payment instructions" hint="Bank details, mobile money or a payment link.">
              <textarea
                id="paymentInstructions"
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                rows={3}
                className="input"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="terms" label="Terms & conditions">
                <textarea
                  id="terms"
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  rows={3}
                  className="input"
                />
              </Field>
              <Field id="warranty" label="Warranty">
                <textarea
                  id="warranty"
                  value={warranty}
                  onChange={(e) => setWarranty(e.target.value)}
                  rows={3}
                  className="input"
                />
              </Field>
            </div>
            <Field id="deliveryInfo" label="Delivery / project info">
              <textarea
                id="deliveryInfo"
                value={deliveryInfo}
                onChange={(e) => setDeliveryInfo(e.target.value)}
                rows={2}
                className="input"
              />
            </Field>
          </section>

          <div className="flex justify-end gap-2">
            <Link
              href={editing ? `/admin/invoices/${invoiceId}` : "/admin/invoices"}
              className="btn-secondary"
            >
              Cancel
            </Link>
            <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary">
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              {saving ? "Saving…" : "Save draft"}
            </button>
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <div className="rounded-xl border border-slate-800 bg-ink-900/60 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Live total
            </h2>
            <p className="mt-3 text-xs text-slate-500">Invoice to</p>
            <p className="font-medium text-white">
              {customer.company || customer.name || "Customer name"}
            </p>
            <div className="mt-4 space-y-2 text-sm">
              <Row label="Subtotal" value={money(totals.subtotal, cur)} />
              {totals.discountTotal > 0 ? (
                <Row label="Discounts" value={`−${money(totals.discountTotal, cur)}`} />
              ) : null}
              {totals.chargesTotal > 0 ? (
                <Row label="Charges" value={money(totals.chargesTotal, cur)} />
              ) : null}
              <Row label="Tax" value={money(totals.taxTotal, cur)} />
              <div className="flex items-center justify-between rounded-lg bg-accent-500/10 px-3 py-2">
                <span className="font-medium text-accent-200">Total</span>
                <span className="text-base font-bold text-white">
                  {money(totals.total, cur)}
                </span>
              </div>
            </div>
          </div>
          <p className="px-1 text-xs text-slate-500">
            Server recalculates every total on save. The branded PDF is generated from these
            details and can be previewed once the draft is saved.
          </p>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="text-slate-200">{value}</span>
    </div>
  );
}
