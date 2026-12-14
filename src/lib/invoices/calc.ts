import {
  toCents,
  toMilli,
  percentToBps,
  mulDiv,
} from "@/lib/invoices/money";
import type {
  CalcItemInput,
  CalcChargeInput,
  CalcResult,
  ItemResult,
  ChargeResult,
  InvoiceTotals,
} from "@/lib/invoices/types";

const clampBps = (bps: number): number => Math.min(Math.max(bps, 0), 10000);
const nonNegative = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

function calcItem(item: CalcItemInput): ItemResult {
  const quantityMilli = Math.max(0, toMilli(item.quantity));
  const unitPriceCents = Math.max(0, toCents(item.unitPrice));

  // quantity (thousandths) × unit price (cents) ÷ 1000 = line subtotal cents.
  const lineSubtotal = mulDiv(quantityMilli, unitPriceCents, 1000);

  let discountBps = 0;
  let discountCents = 0;
  let lineDiscount = 0;

  if (item.discountType === "PERCENT") {
    discountBps = clampBps(percentToBps(item.discountValue));
    lineDiscount = Math.min(lineSubtotal, mulDiv(lineSubtotal, discountBps, 10000));
  } else if (item.discountType === "FIXED") {
    discountCents = Math.max(0, toCents(item.discountValue));
    lineDiscount = Math.min(lineSubtotal, discountCents);
  }

  const taxableBase = lineSubtotal - lineDiscount;
  const taxBps = clampBps(percentToBps(item.taxRate));
  const lineTax = mulDiv(taxableBase, taxBps, 10000);

  return {
    quantityMilli,
    unitPriceCents,
    discountBps,
    discountCents,
    taxBps,
    lineSubtotal,
    lineDiscount,
    lineTax,
    lineTotal: taxableBase + lineTax,
  };
}

function calcCharge(
  charge: CalcChargeInput,
  subtotalAfterDiscounts: number,
): ChargeResult {
  let amount = 0;
  if (charge.type === "PERCENT") {
    const bps = clampBps(percentToBps(charge.value));
    amount = mulDiv(subtotalAfterDiscounts, bps, 10000);
  } else {
    amount = nonNegative(toCents(charge.value));
  }

  const taxBps = charge.taxable ? clampBps(percentToBps(charge.taxRate)) : 0;
  const taxAmount = mulDiv(amount, taxBps, 10000);

  return {
    baseCents: amount,
    taxBps,
    amount,
    taxAmount,
    total: amount + taxAmount,
  };
}

/**
 * Authoritative invoice arithmetic. Percentages:
 *  - item discount/tax apply to (line subtotal − line discount)
 *  - percentage charges apply to the invoice subtotal after all discounts
 *  - charge tax applies to the charge amount (only when `taxable`)
 */
export function calculateInvoice(
  items: CalcItemInput[],
  charges: CalcChargeInput[] = [],
  amountPaidCents = 0,
): CalcResult {
  const itemResults = items.map(calcItem);

  const subtotal = itemResults.reduce((sum, i) => sum + i.lineSubtotal, 0);
  const discountTotal = itemResults.reduce((sum, i) => sum + i.lineDiscount, 0);
  const subtotalAfterDiscounts = subtotal - discountTotal;

  const chargeResults = charges.map((c) => calcCharge(c, subtotalAfterDiscounts));
  const chargesTotal = chargeResults.reduce((sum, c) => sum + c.amount, 0);
  const taxTotal =
    itemResults.reduce((sum, i) => sum + i.lineTax, 0) +
    chargeResults.reduce((sum, c) => sum + c.taxAmount, 0);

  const total = subtotal - discountTotal + chargesTotal + taxTotal;
  const amountPaid = Math.max(0, Math.trunc(amountPaidCents));
  const balance = Math.max(0, total - amountPaid);
  const overpaid = Math.max(0, amountPaid - total);

  const totals: InvoiceTotals = {
    subtotal,
    discountTotal,
    subtotalAfterDiscounts,
    chargesTotal,
    taxTotal,
    total,
    amountPaid,
    balance,
    overpaid,
  };

  return { items: itemResults, charges: chargeResults, totals };
}
