import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/api-auth";
import { COMPANY_NAME, PRIMARY_EMAIL } from "@/lib/constants";
import { calculateInvoice } from "@/lib/invoices/calc";
import {
  centsToDecimalString,
  milliToDecimalString,
  percentToBps,
  toCents,
  formatMoney,
} from "@/lib/invoices/money";
import type {
  InvoiceInput,
  InvoiceProfileInput,
} from "@/lib/invoices/validation";
import type {
  EffectiveStatus,
  InvoiceDetail,
  InvoiceListRow,
  InvoiceStats,
  CustomerDto,
  ProductDto,
  InvoiceProfileDto,
  InvoiceStatus,
} from "@/lib/invoices/dto";
import type { AdminUser } from "@/lib/api-auth";
import type { Customer, Product } from "@prisma/client";

/** Bundled default mark used until an admin uploads their own logo. */
export const DEFAULT_INVOICE_LOGO = "/invoice-logo.png";

// ---------------------------------------------------------------------------
// Prisma <-> integer cents helpers
// ---------------------------------------------------------------------------

type Decimalish = Prisma.Decimal | string | number | null | undefined;

export function decimalToCents(value: Decimalish): number {
  if (value === null || value === undefined) return 0;
  return toCents(String(value));
}

function decFromCents(cents: number): Prisma.Decimal {
  return new Prisma.Decimal(centsToDecimalString(cents));
}

function decFromMilli(milli: number): Prisma.Decimal {
  return new Prisma.Decimal(milliToDecimalString(milli));
}

function decPercentFromBps(bps: number): Prisma.Decimal {
  return new Prisma.Decimal((bps / 100).toFixed(2));
}

function emptyToNull(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

export function parseInvoiceDate(value: string): Date {
  const s = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(`${s}T00:00:00.000Z`);
  return new Date(s);
}

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

function startOfToday(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// ---------------------------------------------------------------------------
// Business profile
// ---------------------------------------------------------------------------

export async function getInvoiceProfile() {
  return prisma.invoiceBusinessProfile.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      name: COMPANY_NAME,
      email: PRIMARY_EMAIL,
      logoUrl: DEFAULT_INVOICE_LOGO,
      defaultCurrency: "LSL",
      defaultTaxRate: new Prisma.Decimal(0),
    },
    update: {},
  });
}

export async function updateInvoiceProfile(
  input: InvoiceProfileInput,
  actor: AdminUser,
) {
  const data = {
    name: input.name,
    address: emptyToNull(input.address),
    email: emptyToNull(input.email),
    phone: emptyToNull(input.phone),
    website: emptyToNull(input.website),
    registrationNumber: emptyToNull(input.registrationNumber),
    taxId: emptyToNull(input.taxId),
    logoUrl: emptyToNull(input.logoUrl),
    bankName: emptyToNull(input.bankName),
    bankAccountName: emptyToNull(input.bankAccountName),
    bankAccountNumber: emptyToNull(input.bankAccountNumber),
    bankBranch: emptyToNull(input.bankBranch),
    bankSwift: emptyToNull(input.bankSwift),
    mobileMoney: emptyToNull(input.mobileMoney),
    paymentReference: emptyToNull(input.paymentReference),
    paymentNotes: emptyToNull(input.paymentNotes),
    defaultCurrency: input.defaultCurrency,
    defaultPaymentTerms: emptyToNull(input.defaultPaymentTerms),
    defaultTaxRate: decPercentFromBps(percentToBps(input.defaultTaxRate)),
    defaultNotes: emptyToNull(input.defaultNotes),
    defaultTerms: emptyToNull(input.defaultTerms),
    defaultWarranty: emptyToNull(input.defaultWarranty),
    defaultDeliveryInfo: emptyToNull(input.defaultDeliveryInfo),
    updatedById: actor.id,
  };

  return prisma.invoiceBusinessProfile.upsert({
    where: { id: "default" },
    create: { id: "default", ...data },
    update: data,
  });
}

export function serializeProfile(p: {
  name: string;
  address: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  registrationNumber: string | null;
  taxId: string | null;
  logoUrl: string | null;
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankBranch: string | null;
  bankSwift: string | null;
  mobileMoney: string | null;
  paymentReference: string | null;
  paymentNotes: string | null;
  defaultCurrency: string;
  defaultPaymentTerms: string | null;
  defaultTaxRate: Decimalish;
  defaultNotes: string | null;
  defaultTerms: string | null;
  defaultWarranty: string | null;
  defaultDeliveryInfo: string | null;
}): InvoiceProfileDto {
  return {
    name: p.name,
    address: p.address,
    email: p.email,
    phone: p.phone,
    website: p.website,
    registrationNumber: p.registrationNumber,
    taxId: p.taxId,
    logoUrl: p.logoUrl,
    bankName: p.bankName,
    bankAccountName: p.bankAccountName,
    bankAccountNumber: p.bankAccountNumber,
    bankBranch: p.bankBranch,
    bankSwift: p.bankSwift,
    mobileMoney: p.mobileMoney,
    paymentReference: p.paymentReference,
    paymentNotes: p.paymentNotes,
    defaultCurrency: p.defaultCurrency,
    defaultPaymentTerms: p.defaultPaymentTerms,
    defaultTaxRate: String(p.defaultTaxRate),
    defaultNotes: p.defaultNotes,
    defaultTerms: p.defaultTerms,
    defaultWarranty: p.defaultWarranty,
    defaultDeliveryInfo: p.defaultDeliveryInfo,
  };
}

// ---------------------------------------------------------------------------
// Invoice number (atomic, never reused)
// ---------------------------------------------------------------------------

export async function nextInvoiceNumber(tx: Prisma.TransactionClient): Promise<string> {
  const year = new Date().getUTCFullYear();
  const key = `invoice-${year}`;
  const rows = await tx.$queryRaw<Array<{ value: number }>>`
    INSERT INTO "InvoiceCounter" ("id", "value", "updatedAt")
    VALUES (${key}, 1, now())
    ON CONFLICT ("id") DO UPDATE
      SET "value" = "InvoiceCounter"."value" + 1, "updatedAt" = now()
    RETURNING "value";
  `;
  const value = Number(rows[0]?.value ?? 1);
  return `ADAPT-${year}-${String(value).padStart(4, "0")}`;
}

// ---------------------------------------------------------------------------
// Write payload builder
// ---------------------------------------------------------------------------

interface ProfileSnapshot {
  name: string;
  address: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  registrationNumber: string | null;
  taxId: string | null;
  logoUrl: string | null;
}

function buildWriteData(input: InvoiceInput, profile: ProfileSnapshot) {
  const calc = calculateInvoice(input.items, input.charges, 0);

  const items = input.items.map((item, index) => {
    const r = calc.items[index];
    const discountValue =
      item.discountType === "PERCENT"
        ? decPercentFromBps(r.discountBps)
        : item.discountType === "FIXED"
          ? decFromCents(r.discountCents)
          : new Prisma.Decimal(0);
    return {
      position: index,
      description: item.description,
      quantity: decFromMilli(r.quantityMilli),
      unitPrice: decFromCents(r.unitPriceCents),
      discountType: item.discountType,
      discountValue,
      taxRate: decPercentFromBps(r.taxBps),
      lineSubtotal: decFromCents(r.lineSubtotal),
      lineDiscount: decFromCents(r.lineDiscount),
      lineTax: decFromCents(r.lineTax),
      lineTotal: decFromCents(r.lineTotal),
      productId: item.productId || null,
    };
  });

  const charges = input.charges.map((charge, index) => {
    const r = calc.charges[index];
    return {
      position: index,
      label: charge.label,
      type: charge.type,
      value:
        charge.type === "PERCENT"
          ? decPercentFromBps(percentToBps(charge.value))
          : decFromCents(r.baseCents),
      taxable: charge.taxable,
      taxRate: decPercentFromBps(r.taxBps),
      amount: decFromCents(r.amount),
      taxAmount: decFromCents(r.taxAmount),
      total: decFromCents(r.total),
    };
  });

  const scalar = {
    currency: input.currency,
    issueDate: parseInvoiceDate(input.issueDate),
    dueDate: parseInvoiceDate(input.dueDate),
    paymentTerms: emptyToNull(input.paymentTerms),
    customerRef: emptyToNull(input.customerRef),
    poNumber: emptyToNull(input.poNumber),
    customerName: input.customer.name,
    customerCompany: emptyToNull(input.customer.company),
    customerContactPerson: emptyToNull(input.customer.contactPerson),
    customerEmail: emptyToNull(input.customer.email),
    customerPhone: emptyToNull(input.customer.phone),
    customerBillingAddress: emptyToNull(input.customer.billingAddress),
    customerReference: emptyToNull(input.customer.reference),
    businessName: profile.name,
    businessAddress: profile.address,
    businessEmail: profile.email,
    businessPhone: profile.phone,
    businessWebsite: profile.website,
    businessRegistration: profile.registrationNumber,
    businessTaxId: profile.taxId,
    businessLogoUrl: profile.logoUrl,
    notes: emptyToNull(input.notes),
    paymentInstructions: emptyToNull(input.paymentInstructions),
    terms: emptyToNull(input.terms),
    warranty: emptyToNull(input.warranty),
    deliveryInfo: emptyToNull(input.deliveryInfo),
    subtotal: decFromCents(calc.totals.subtotal),
    discountTotal: decFromCents(calc.totals.discountTotal),
    taxTotal: decFromCents(calc.totals.taxTotal),
    chargesTotal: decFromCents(calc.totals.chargesTotal),
    total: decFromCents(calc.totals.total),
  };

  return { scalar, items, charges };
}

// ---------------------------------------------------------------------------
// Include / serialisers
// ---------------------------------------------------------------------------

export const invoiceDetailInclude = {
  items: { orderBy: { position: "asc" as const } },
  charges: { orderBy: { position: "asc" as const } },
  payments: {
    orderBy: { paidAt: "desc" as const },
    include: { createdBy: { select: { name: true } } },
  },
  events: {
    orderBy: { createdAt: "desc" as const },
    include: { actor: { select: { name: true } } },
  },
} satisfies Prisma.InvoiceInclude;

type InvoiceWithDetail = Prisma.InvoiceGetPayload<{ include: typeof invoiceDetailInclude }>;

export function effectiveStatus(invoice: {
  status: InvoiceStatus | string;
  total: Decimalish;
  amountPaid: Decimalish;
  dueDate: Date;
}): EffectiveStatus {
  const status = invoice.status as InvoiceStatus;
  if (status === "CANCELLED") return "CANCELLED";
  if (status === "DRAFT") return "DRAFT";
  if (status === "PAID") return "PAID";

  const total = decimalToCents(invoice.total);
  const paid = decimalToCents(invoice.amountPaid);
  const balance = Math.max(0, total - paid);
  if (invoice.dueDate.getTime() < startOfToday().getTime() && balance > 0) {
    return "OVERDUE";
  }
  if (paid > 0 && balance > 0) return "PARTIALLY_PAID";
  return "SENT";
}

export function serializeInvoiceRow(invoice: {
  id: string;
  number: string;
  status: InvoiceStatus | string;
  currency: string;
  issueDate: Date;
  dueDate: Date;
  customerName: string;
  customerCompany: string | null;
  total: Decimalish;
  amountPaid: Decimalish;
  createdAt: Date;
}): InvoiceListRow {
  const totalCents = decimalToCents(invoice.total);
  const amountPaidCents = decimalToCents(invoice.amountPaid);
  return {
    id: invoice.id,
    number: invoice.number,
    status: invoice.status as InvoiceStatus,
    effectiveStatus: effectiveStatus(invoice),
    currency: invoice.currency,
    issueDate: isoDate(invoice.issueDate),
    dueDate: isoDate(invoice.dueDate),
    customerName: invoice.customerName,
    customerCompany: invoice.customerCompany,
    totalCents,
    amountPaidCents,
    balanceCents: Math.max(0, totalCents - amountPaidCents),
    createdAt: invoice.createdAt.toISOString(),
  };
}

export function serializeInvoiceDetail(inv: InvoiceWithDetail): InvoiceDetail {
  const subtotalCents = decimalToCents(inv.subtotal);
  const discountTotalCents = decimalToCents(inv.discountTotal);
  const chargesTotalCents = decimalToCents(inv.chargesTotal);
  const taxTotalCents = decimalToCents(inv.taxTotal);
  const totalCents = decimalToCents(inv.total);
  const amountPaidCents = decimalToCents(inv.amountPaid);

  return {
    id: inv.id,
    number: inv.number,
    status: inv.status,
    effectiveStatus: effectiveStatus(inv),
    currency: inv.currency,
    issueDate: isoDate(inv.issueDate),
    dueDate: isoDate(inv.dueDate),
    paymentTerms: inv.paymentTerms,
    customerId: inv.customerId,
    customerRef: inv.customerRef,
    poNumber: inv.poNumber,
    customer: {
      name: inv.customerName,
      company: inv.customerCompany,
      contactPerson: inv.customerContactPerson,
      email: inv.customerEmail,
      phone: inv.customerPhone,
      billingAddress: inv.customerBillingAddress,
      reference: inv.customerReference,
    },
    business: {
      name: inv.businessName,
      address: inv.businessAddress,
      email: inv.businessEmail,
      phone: inv.businessPhone,
      website: inv.businessWebsite,
      registrationNumber: inv.businessRegistration,
      taxId: inv.businessTaxId,
      logoUrl: inv.businessLogoUrl,
    },
    notes: inv.notes,
    paymentInstructions: inv.paymentInstructions,
    terms: inv.terms,
    warranty: inv.warranty,
    deliveryInfo: inv.deliveryInfo,
    items: inv.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      description: i.description,
      quantity: String(i.quantity),
      unitPrice: String(i.unitPrice),
      discountType: i.discountType,
      discountValue: String(i.discountValue),
      taxRate: String(i.taxRate),
      lineSubtotalCents: decimalToCents(i.lineSubtotal),
      lineDiscountCents: decimalToCents(i.lineDiscount),
      lineTaxCents: decimalToCents(i.lineTax),
      lineTotalCents: decimalToCents(i.lineTotal),
    })),
    charges: inv.charges.map((c) => ({
      id: c.id,
      label: c.label,
      type: c.type,
      value: String(c.value),
      taxable: c.taxable,
      taxRate: String(c.taxRate),
      amountCents: decimalToCents(c.amount),
      taxAmountCents: decimalToCents(c.taxAmount),
      totalCents: decimalToCents(c.total),
    })),
    payments: inv.payments.map((p) => ({
      id: p.id,
      amountCents: decimalToCents(p.amount),
      paidAt: isoDate(p.paidAt),
      method: p.method,
      reference: p.reference,
      note: p.note,
      createdByName: p.createdBy?.name ?? null,
      createdAt: p.createdAt.toISOString(),
    })),
    events: inv.events.map((e) => ({
      id: e.id,
      action: e.action,
      detail: e.detail,
      actorName: e.actor?.name ?? null,
      createdAt: e.createdAt.toISOString(),
    })),
    totals: {
      subtotalCents,
      discountTotalCents,
      subtotalAfterDiscountsCents: subtotalCents - discountTotalCents,
      chargesTotalCents,
      taxTotalCents,
      totalCents,
      amountPaidCents,
      balanceCents: Math.max(0, totalCents - amountPaidCents),
      overpaidCents: Math.max(0, amountPaidCents - totalCents),
    },
    createdAt: inv.createdAt.toISOString(),
    updatedAt: inv.updatedAt.toISOString(),
    sentAt: inv.sentAt?.toISOString() ?? null,
    paidAt: inv.paidAt?.toISOString() ?? null,
    cancelledAt: inv.cancelledAt?.toISOString() ?? null,
  };
}

export function serializeCustomer(c: Customer): CustomerDto {
  return {
    id: c.id,
    name: c.name,
    company: c.company,
    contactPerson: c.contactPerson,
    email: c.email,
    phone: c.phone,
    billingAddress: c.billingAddress,
    reference: c.reference,
    notes: c.notes,
    active: c.active,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

export function serializeProduct(p: Product): ProductDto {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    sku: p.sku,
    unitPrice: String(p.unitPrice),
    unitPriceCents: decimalToCents(p.unitPrice),
    category: p.category,
    active: p.active,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export async function createInvoice(
  input: InvoiceInput,
  actor: AdminUser,
  ip?: string,
): Promise<InvoiceWithDetail> {
  const profile = await getInvoiceProfile();
  const { scalar, items, charges } = buildWriteData(input, profile);

  try {
    return await prisma.$transaction(async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.invoice.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          include: invoiceDetailInclude,
        });
        if (existing) return existing;
      }

      const number = await nextInvoiceNumber(tx);
      const customerId = input.customerId
        ? (
            await tx.customer.findUnique({
              where: { id: input.customerId },
              select: { id: true },
            })
          )?.id ?? null
        : null;

      const invoice = await tx.invoice.create({
        data: {
          ...scalar,
          number,
          status: "DRAFT",
          customerId,
          idempotencyKey: input.idempotencyKey || null,
          createdById: actor.id,
          items: { create: items },
          charges: { create: charges },
        },
        include: invoiceDetailInclude,
      });

      await tx.invoiceEvent.create({
        data: {
          invoiceId: invoice.id,
          action: "created",
          detail: `Invoice ${number} created as a draft.`,
          actorId: actor.id,
          ip: ip ?? null,
        },
      });

      return invoice;
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002" &&
      input.idempotencyKey
    ) {
      const existing = await prisma.invoice.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: invoiceDetailInclude,
      });
      if (existing) return existing;
    }
    throw err;
  }
}

export async function updateInvoiceDraft(
  id: string,
  input: InvoiceInput,
  actor: AdminUser,
  ip?: string,
): Promise<InvoiceWithDetail> {
  const profile = await getInvoiceProfile();
  const { scalar, items, charges } = buildWriteData(input, profile);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.invoice.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!existing) throw new ApiError(404, "Invoice not found.");
    if (existing.status !== "DRAFT") {
      throw new ApiError(
        409,
        "Only draft invoices can be edited. Duplicate it or cancel it and create a new invoice instead.",
      );
    }

    const customerId = input.customerId
      ? (
          await tx.customer.findUnique({
            where: { id: input.customerId },
            select: { id: true },
          })
        )?.id ?? null
      : null;

    await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
    await tx.invoiceCharge.deleteMany({ where: { invoiceId: id } });

    const updated = await tx.invoice.update({
      where: { id },
      data: {
        ...scalar,
        customerId,
        items: { create: items },
        charges: { create: charges },
      },
      include: invoiceDetailInclude,
    });

    await tx.invoiceEvent.create({
      data: {
        invoiceId: id,
        action: "updated",
        detail: "Draft invoice details updated.",
        actorId: actor.id,
        ip: ip ?? null,
      },
    });

    return updated;
  });
}

export async function deleteInvoiceDraft(id: string): Promise<{ number: string }> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.invoice.findUnique({
      where: { id },
      select: { status: true, number: true },
    });
    if (!existing) throw new ApiError(404, "Invoice not found.");
    if (existing.status !== "DRAFT") {
      throw new ApiError(
        409,
        "Only draft invoices can be deleted. Cancel issued invoices to preserve the record.",
      );
    }
    await tx.invoice.delete({ where: { id } });
    return { number: existing.number };
  });
}

async function sumPayments(
  tx: Prisma.TransactionClient,
  invoiceId: string,
): Promise<number> {
  const agg = await tx.payment.aggregate({
    where: { invoiceId },
    _sum: { amount: true },
  });
  return decimalToCents(agg._sum.amount);
}

async function applyPaidState(
  tx: Prisma.TransactionClient,
  invoiceId: string,
  totalCents: number,
): Promise<void> {
  const paidCents = await sumPayments(tx, invoiceId);
  const fullyPaid = totalCents > 0 && paidCents >= totalCents;
  const latest = await tx.payment.findFirst({
    where: { invoiceId },
    orderBy: { paidAt: "desc" },
    select: { paidAt: true },
  });
  await tx.invoice.update({
    where: { id: invoiceId },
    data: {
      amountPaid: decFromCents(paidCents),
      status: fullyPaid ? "PAID" : paidCents > 0 ? "PARTIALLY_PAID" : "SENT",
      paidAt: fullyPaid ? latest?.paidAt ?? new Date() : null,
    },
  });
}

export async function recordPayment(
  invoiceId: string,
  input: { amount: string | number; paidAt: string; method?: string; reference?: string; note?: string },
  actor: AdminUser,
  ip?: string,
): Promise<InvoiceWithDetail> {
  return prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      select: { status: true, total: true, amountPaid: true, currency: true, number: true },
    });
    if (!invoice) throw new ApiError(404, "Invoice not found.");
    if (invoice.status === "CANCELLED") {
      throw new ApiError(409, "Cannot record a payment against a cancelled invoice.");
    }
    if (invoice.status === "DRAFT") {
      throw new ApiError(409, "Issue the invoice (mark it as sent) before recording payments.");
    }

    const amountCents = toCents(input.amount);
    if (amountCents <= 0) throw new ApiError(422, "Payment amount must be greater than zero.");

    const totalCents = decimalToCents(invoice.total);
    const paidCents = decimalToCents(invoice.amountPaid);
    const balance = Math.max(0, totalCents - paidCents);
    if (amountCents > balance) {
      throw new ApiError(
        422,
        `Payment exceeds the outstanding balance of ${formatMoney(balance, invoice.currency)}.`,
      );
    }

    await tx.payment.create({
      data: {
        invoiceId,
        amount: decFromCents(amountCents),
        paidAt: parseInvoiceDate(input.paidAt),
        method: emptyToNull(input.method),
        reference: emptyToNull(input.reference),
        note: emptyToNull(input.note),
        createdById: actor.id,
      },
    });

    await applyPaidState(tx, invoiceId, totalCents);

    await tx.invoiceEvent.create({
      data: {
        invoiceId,
        action: "payment.recorded",
        detail: `Payment of ${formatMoney(amountCents, invoice.currency)} recorded.`,
        actorId: actor.id,
        ip: ip ?? null,
      },
    });

    return tx.invoice.findUniqueOrThrow({
      where: { id: invoiceId },
      include: invoiceDetailInclude,
    });
  });
}

export async function deletePayment(
  invoiceId: string,
  paymentId: string,
  actor: AdminUser,
  ip?: string,
): Promise<InvoiceWithDetail> {
  return prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      select: { status: true, total: true, number: true },
    });
    if (!invoice) throw new ApiError(404, "Invoice not found.");
    if (invoice.status === "CANCELLED") {
      throw new ApiError(409, "Cannot modify payments on a cancelled invoice.");
    }

    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment || payment.invoiceId !== invoiceId) {
      throw new ApiError(404, "Payment not found.");
    }

    await tx.payment.delete({ where: { id: paymentId } });
    await applyPaidState(tx, invoiceId, decimalToCents(invoice.total));

    await tx.invoiceEvent.create({
      data: {
        invoiceId,
        action: "payment.removed",
        detail: "A recorded payment was removed.",
        actorId: actor.id,
        ip: ip ?? null,
      },
    });

    return tx.invoice.findUniqueOrThrow({
      where: { id: invoiceId },
      include: invoiceDetailInclude,
    });
  });
}

export async function markInvoiceSent(
  invoiceId: string,
  actor: AdminUser,
  detail: string,
  ip?: string,
): Promise<InvoiceWithDetail> {
  return prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      select: { status: true, sentAt: true },
    });
    if (!invoice) throw new ApiError(404, "Invoice not found.");
    if (invoice.status === "CANCELLED") {
      throw new ApiError(409, "Cannot send a cancelled invoice.");
    }

    const updated = await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        status: invoice.status === "DRAFT" ? "SENT" : invoice.status,
        sentAt: invoice.sentAt ?? new Date(),
      },
      include: invoiceDetailInclude,
    });

    await tx.invoiceEvent.create({
      data: {
        invoiceId,
        action: "sent",
        detail,
        actorId: actor.id,
        ip: ip ?? null,
      },
    });

    return updated;
  });
}

export async function cancelInvoice(
  invoiceId: string,
  actor: AdminUser,
  ip?: string,
): Promise<InvoiceWithDetail> {
  return prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      select: { status: true, amountPaid: true, number: true },
    });
    if (!invoice) throw new ApiError(404, "Invoice not found.");
    if (invoice.status === "CANCELLED") {
      return tx.invoice.findUniqueOrThrow({ where: { id: invoiceId }, include: invoiceDetailInclude });
    }
    if (decimalToCents(invoice.amountPaid) > 0) {
      throw new ApiError(
        409,
        "This invoice has recorded payments. Remove the payments before cancelling it.",
      );
    }

    const updated = await tx.invoice.update({
      where: { id: invoiceId },
      data: { status: "CANCELLED", cancelledAt: new Date() },
      include: invoiceDetailInclude,
    });

    await tx.invoiceEvent.create({
      data: {
        invoiceId,
        action: "cancelled",
        detail: `Invoice ${invoice.number} cancelled. The record is preserved.`,
        actorId: actor.id,
        ip: ip ?? null,
      },
    });

    return updated;
  });
}

export async function duplicateInvoice(
  invoiceId: string,
  actor: AdminUser,
  ip?: string,
): Promise<InvoiceWithDetail> {
  const original = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: invoiceDetailInclude,
  });
  if (!original) throw new ApiError(404, "Invoice not found.");

  const profile = await getInvoiceProfile();

  return prisma.$transaction(async (tx) => {
    const number = await nextInvoiceNumber(tx);
    const issue = startOfToday();
    const dayMs = 86_400_000;
    const spanDays = Math.max(
      0,
      Math.round((original.dueDate.getTime() - original.issueDate.getTime()) / dayMs),
    );
    const due = new Date(issue.getTime() + spanDays * dayMs);

    const copy = await tx.invoice.create({
      data: {
        number,
        status: "DRAFT",
        currency: original.currency,
        issueDate: issue,
        dueDate: due,
        paymentTerms: original.paymentTerms,
        customerRef: original.customerRef,
        poNumber: original.poNumber,
        customerId: original.customerId,
        customerName: original.customerName,
        customerCompany: original.customerCompany,
        customerContactPerson: original.customerContactPerson,
        customerEmail: original.customerEmail,
        customerPhone: original.customerPhone,
        customerBillingAddress: original.customerBillingAddress,
        customerReference: original.customerReference,
        businessName: profile.name,
        businessAddress: profile.address,
        businessEmail: profile.email,
        businessPhone: profile.phone,
        businessWebsite: profile.website,
        businessRegistration: profile.registrationNumber,
        businessTaxId: profile.taxId,
        businessLogoUrl: profile.logoUrl,
        notes: original.notes,
        paymentInstructions: original.paymentInstructions,
        terms: original.terms,
        warranty: original.warranty,
        deliveryInfo: original.deliveryInfo,
        subtotal: original.subtotal,
        discountTotal: original.discountTotal,
        taxTotal: original.taxTotal,
        chargesTotal: original.chargesTotal,
        total: original.total,
        amountPaid: new Prisma.Decimal(0),
        createdById: actor.id,
        items: {
          create: original.items.map((i) => ({
            position: i.position,
            description: i.description,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            discountType: i.discountType,
            discountValue: i.discountValue,
            taxRate: i.taxRate,
            lineSubtotal: i.lineSubtotal,
            lineDiscount: i.lineDiscount,
            lineTax: i.lineTax,
            lineTotal: i.lineTotal,
            productId: i.productId,
          })),
        },
        charges: {
          create: original.charges.map((c) => ({
            position: c.position,
            label: c.label,
            type: c.type,
            value: c.value,
            taxable: c.taxable,
            taxRate: c.taxRate,
            amount: c.amount,
            taxAmount: c.taxAmount,
            total: c.total,
          })),
        },
      },
      include: invoiceDetailInclude,
    });

    await tx.invoiceEvent.create({
      data: {
        invoiceId: copy.id,
        action: "duplicated",
        detail: `Draft created from invoice ${original.number}.`,
        actorId: actor.id,
        ip: ip ?? null,
      },
    });

    return copy;
  });
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

export async function getInvoiceStats(): Promise<InvoiceStats> {
  const invoices = await prisma.invoice.findMany({
    select: {
      status: true,
      total: true,
      amountPaid: true,
      dueDate: true,
    },
  });

  const counts = {
    all: invoices.length,
    draft: 0,
    sent: 0,
    partiallyPaid: 0,
    paid: 0,
    overdue: 0,
    cancelled: 0,
  };
  let invoicedCents = 0;
  let outstandingCents = 0;
  let overdueCents = 0;
  let paidCents = 0;

  for (const inv of invoices) {
    const total = decimalToCents(inv.total);
    const paid = decimalToCents(inv.amountPaid);
    const balance = Math.max(0, total - paid);
    const effective = effectiveStatus(inv);
    if (effective === "DRAFT") counts.draft += 1;
    else if (effective === "SENT") counts.sent += 1;
    else if (effective === "PARTIALLY_PAID") counts.partiallyPaid += 1;
    else if (effective === "PAID") counts.paid += 1;
    else if (effective === "OVERDUE") counts.overdue += 1;
    else if (effective === "CANCELLED") counts.cancelled += 1;

    if (effective !== "CANCELLED") {
      invoicedCents += total;
      paidCents += paid;
      if (effective !== "DRAFT") outstandingCents += balance;
      if (effective === "OVERDUE") overdueCents += balance;
    }
  }

  return {
    counts,
    totals: { invoicedCents, outstandingCents, overdueCents, paidCents },
  };
}
