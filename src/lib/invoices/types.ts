// Client-safe invoice types and calculation contracts.
// No Prisma / server imports here so the same engine runs in the browser
// (live preview) and on the server (authoritative persistence).

export type DiscountKind = "NONE" | "PERCENT" | "FIXED";
export type ChargeKind = "FIXED" | "PERCENT";

export interface CalcItemInput {
  quantity: string | number;
  unitPrice: string | number;
  discountType: DiscountKind;
  discountValue: string | number;
  taxRate: string | number;
}

export interface CalcChargeInput {
  type: ChargeKind;
  value: string | number;
  taxable: boolean;
  taxRate: string | number;
}

export interface ItemResult {
  /** Quantity in thousandths (3 decimal places). */
  quantityMilli: number;
  /** Unit price in minor units (cents). */
  unitPriceCents: number;
  discountBps: number;
  discountCents: number;
  taxBps: number;
  lineSubtotal: number;
  lineDiscount: number;
  lineTax: number;
  lineTotal: number;
}

export interface ChargeResult {
  baseCents: number;
  taxBps: number;
  amount: number;
  taxAmount: number;
  total: number;
}

export interface InvoiceTotals {
  /** Sum of line subtotals before discounts. */
  subtotal: number;
  /** Sum of line discounts. */
  discountTotal: number;
  /** Subtotal after discounts (the base for percentage charges). */
  subtotalAfterDiscounts: number;
  /** Sum of additional charge base amounts (tax excluded). */
  chargesTotal: number;
  /** Line tax + charge tax. */
  taxTotal: number;
  /** Final payable amount. */
  total: number;
  /** amountPaid passed through for convenience. */
  amountPaid: number;
  /** Outstanding balance (never below zero). */
  balance: number;
  /** Any overpayment beyond the total. */
  overpaid: number;
}

export interface CalcResult {
  items: ItemResult[];
  charges: ChargeResult[];
  totals: InvoiceTotals;
}
