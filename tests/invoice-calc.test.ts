import { describe, it, expect } from "vitest";
import { calculateInvoice } from "@/lib/invoices/calc";
import {
  toCents,
  toMilli,
  percentToBps,
  centsToDecimalString,
  milliToDecimalString,
  formatMoney,
  mulDiv,
} from "@/lib/invoices/money";

describe("money parsing and formatting", () => {
  it("parses money with separators and half-up rounding", () => {
    expect(toCents("1,234.565")).toBe(123457);
    expect(toCents("0.004")).toBe(0);
    expect(toCents("0.005")).toBe(1);
    expect(toCents("12.3")).toBe(1230);
    expect(toCents("")).toBe(0);
    expect(toCents(-5)).toBe(-500);
  });

  it("parses quantities and percentages", () => {
    expect(toMilli("1.2345")).toBe(1235);
    expect(toMilli("0.333")).toBe(333);
    expect(percentToBps("15.5")).toBe(1550);
    expect(percentToBps("100")).toBe(10000);
  });

  it("serialises scaled integers back to decimal strings", () => {
    expect(centsToDecimalString(123456)).toBe("1234.56");
    expect(centsToDecimalString(-5)).toBe("-0.05");
    expect(milliToDecimalString(1500)).toBe("1.5");
    expect(milliToDecimalString(1234)).toBe("1.234");
  });

  it("formats currency", () => {
    expect(formatMoney(123456, "LSL")).toBe("M 1,234.56");
    expect(formatMoney(100, "USD")).toBe("$1.00");
    expect(formatMoney(-250, "ZAR")).toBe("-R 2.50");
  });

  it("does integer half-up division", () => {
    expect(mulDiv(5000, 1, 10000)).toBe(1);
    expect(mulDiv(4999, 1, 10000)).toBe(0);
  });
});

describe("calculateInvoice", () => {
  it("handles a simple line", () => {
    const r = calculateInvoice([
      { quantity: "2", unitPrice: "100.00", discountType: "NONE", discountValue: "0", taxRate: "0" },
    ]);
    expect(r.totals.subtotal).toBe(20000);
    expect(r.totals.taxTotal).toBe(0);
    expect(r.totals.total).toBe(20000);
  });

  it("applies percentage discount then tax", () => {
    const r = calculateInvoice([
      { quantity: "1", unitPrice: "1000.00", discountType: "PERCENT", discountValue: "10", taxRate: "15" },
    ]);
    expect(r.items[0].lineSubtotal).toBe(100000);
    expect(r.items[0].lineDiscount).toBe(10000);
    expect(r.items[0].lineTax).toBe(13500);
    expect(r.totals.total).toBe(103500);
  });

  it("rounds tax half-up at the minor unit", () => {
    const r = calculateInvoice([
      { quantity: "1", unitPrice: "0.10", discountType: "NONE", discountValue: "0", taxRate: "5" },
    ]);
    expect(r.items[0].lineTax).toBe(1);
  });

  it("caps a fixed discount at the line subtotal", () => {
    const r = calculateInvoice([
      { quantity: "1", unitPrice: "50.00", discountType: "FIXED", discountValue: "100.00", taxRate: "0" },
    ]);
    expect(r.items[0].lineDiscount).toBe(5000);
    expect(r.totals.total).toBe(0);
  });

  it("combines lines, fixed and percentage charges, and reconciles", () => {
    const r = calculateInvoice(
      [
        { quantity: "3", unitPrice: "100.25", discountType: "NONE", discountValue: "0", taxRate: "15" },
        { quantity: "0.333", unitPrice: "10.00", discountType: "NONE", discountValue: "0", taxRate: "0" },
      ],
      [
        { type: "FIXED", value: "50.00", taxable: false, taxRate: "0" },
        { type: "PERCENT", value: "5", taxable: false, taxRate: "0" },
      ],
    );
    expect(r.items[0].lineSubtotal).toBe(30075);
    expect(r.items[0].lineTax).toBe(4511);
    expect(r.items[1].lineSubtotal).toBe(333);
    expect(r.totals.subtotal).toBe(30408);
    expect(r.totals.chargesTotal).toBe(6520);
    expect(r.totals.taxTotal).toBe(4511);
    expect(r.totals.total).toBe(41439);
    const recomposed =
      r.totals.subtotal - r.totals.discountTotal + r.totals.chargesTotal + r.totals.taxTotal;
    expect(recomposed).toBe(r.totals.total);
  });

  it("taxes a charge only when marked taxable", () => {
    const r = calculateInvoice(
      [{ quantity: "1", unitPrice: "1000.00", discountType: "NONE", discountValue: "0", taxRate: "0" }],
      [{ type: "FIXED", value: "100", taxable: true, taxRate: "15" }],
    );
    expect(r.charges[0].amount).toBe(10000);
    expect(r.charges[0].taxAmount).toBe(1500);
    expect(r.totals.total).toBe(111500);
  });

  it("computes balances and overpayment", () => {
    const base = [
      { quantity: "1", unitPrice: "100.00", discountType: "NONE" as const, discountValue: "0", taxRate: "0" },
    ];
    const partial = calculateInvoice(base, [], 4000);
    expect(partial.totals.balance).toBe(6000);
    expect(partial.totals.overpaid).toBe(0);
    const over = calculateInvoice(base, [], 12000);
    expect(over.totals.balance).toBe(0);
    expect(over.totals.overpaid).toBe(2000);
  });

  it("always reconciles across varied inputs", () => {
    let seed = 42;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let n = 0; n < 200; n += 1) {
      const items = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => ({
        quantity: (rnd() * 10).toFixed(3),
        unitPrice: (rnd() * 5000).toFixed(2),
        discountType: (["NONE", "PERCENT", "FIXED"] as const)[Math.floor(rnd() * 3)],
        discountValue: (rnd() * 40).toFixed(2),
        taxRate: (rnd() * 20).toFixed(2),
      }));
      const charges = Array.from({ length: Math.floor(rnd() * 3) }, () => ({
        type: (["FIXED", "PERCENT"] as const)[Math.floor(rnd() * 2)],
        value: (rnd() * 200).toFixed(2),
        taxable: rnd() > 0.5,
        taxRate: (rnd() * 20).toFixed(2),
      }));
      const r = calculateInvoice(items, charges);
      const recomposed =
        r.totals.subtotal - r.totals.discountTotal + r.totals.chargesTotal + r.totals.taxTotal;
      expect(recomposed).toBe(r.totals.total);
      expect(r.totals.total).toBeGreaterThanOrEqual(0);
      for (const item of r.items) {
        expect(item.lineDiscount).toBeGreaterThanOrEqual(0);
        expect(item.lineDiscount).toBeLessThanOrEqual(item.lineSubtotal);
      }
    }
  });
});
