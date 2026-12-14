import { z } from "zod";
import { isSafeUrlOrPath } from "@/lib/safe-url";

const MAX_MONEY = 1_000_000_000; // 1 billion major units

function isDecimal(value: string | number, max: number, allowZero = true): boolean {
  if (typeof value === "number" && !Number.isFinite(value)) return false;
  const raw = String(value).trim().replace(/[,\s_]/g, "");
  if (!/^\d*(\.\d*)?$/.test(raw) || raw === "" || raw === ".") return false;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > max) return false;
  if (!allowZero && n === 0) return false;
  return true;
}

const decimalField = (max: number, message: string, allowZero = true) =>
  z
    .union([z.string(), z.number()])
    .refine((v) => isDecimal(v, max, allowZero), message);

const percentField = (message: string) => decimalField(100, message, true);

const optionalText = (max: number) =>
  z.string().trim().max(max, "This field is too long.").optional().or(z.literal(""));

const optionalEmail = () =>
  z.string().trim().email("Enter a valid email.").max(160).optional().or(z.literal(""));

/** Accepts YYYY-MM-DD or a full ISO timestamp. */
export const invoiceDate = z
  .string()
  .trim()
  .min(1, "A date is required.")
  .refine((v) => !Number.isNaN(new Date(v).getTime()), "Enter a valid date.");

export const invoiceItemSchema = z
  .object({
    id: z.string().max(40).optional(),
    productId: z.string().max(40).optional().nullable(),
    description: z.string().trim().min(1, "Item description is required.").max(500),
    quantity: decimalField(1_000_000, "Enter a valid quantity.", false),
    unitPrice: decimalField(MAX_MONEY, "Enter a valid unit price."),
    discountType: z.enum(["NONE", "PERCENT", "FIXED"]).default("NONE"),
    discountValue: decimalField(MAX_MONEY, "Enter a valid discount."),
    taxRate: percentField("Tax rate must be between 0 and 100."),
  })
  .superRefine((val, ctx) => {
    if (
      val.discountType === "PERCENT" &&
      Number(String(val.discountValue).replace(/[,\s]/g, "")) > 100
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 100%.",
      });
    }
  });

export const invoiceChargeSchema = z
  .object({
    id: z.string().max(40).optional(),
    label: z.string().trim().min(1, "Charge label is required.").max(160),
    type: z.enum(["FIXED", "PERCENT"]).default("FIXED"),
    value: decimalField(MAX_MONEY, "Enter a valid charge amount."),
    taxable: z.boolean().optional().default(false),
    taxRate: percentField("Tax rate must be between 0 and 100."),
  })
  .superRefine((val, ctx) => {
    if (
      val.type === "PERCENT" &&
      Number(String(val.value).replace(/[,\s]/g, "")) > 100
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "Percentage charge cannot exceed 100%.",
      });
    }
  });

export const invoiceCustomerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required.").max(160),
  company: optionalText(160),
  contactPerson: optionalText(120),
  email: optionalEmail(),
  phone: optionalText(40),
  billingAddress: optionalText(500),
  reference: optionalText(120),
});

export const invoiceInputSchema = z
  .object({
    idempotencyKey: z.string().trim().max(100).optional(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Use a three-letter currency code."),
    issueDate: invoiceDate,
    dueDate: invoiceDate,
    paymentTerms: optionalText(200),
    customerId: z.string().max(40).optional().nullable(),
    customer: invoiceCustomerSchema,
    customerRef: optionalText(120),
    poNumber: optionalText(120),
    items: z.array(invoiceItemSchema).min(1, "Add at least one line item.").max(200),
    charges: z.array(invoiceChargeSchema).max(50).optional().default([]),
    notes: optionalText(4000),
    paymentInstructions: optionalText(4000),
    terms: optionalText(4000),
    warranty: optionalText(2000),
    deliveryInfo: optionalText(2000),
  })
  .superRefine((val, ctx) => {
    if (new Date(val.dueDate).getTime() < new Date(val.issueDate).getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["dueDate"],
        message: "Due date cannot be earlier than the issue date.",
      });
    }
  });

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required.").max(160),
  company: optionalText(160),
  contactPerson: optionalText(120),
  email: optionalEmail(),
  phone: optionalText(40),
  billingAddress: optionalText(500),
  reference: optionalText(120),
  notes: optionalText(2000),
  active: z.boolean().optional().default(true),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required.").max(160),
  description: optionalText(1000),
  sku: optionalText(80),
  unitPrice: decimalField(MAX_MONEY, "Enter a valid unit price."),
  category: optionalText(80),
  active: z.boolean().optional().default(true),
});

export const invoiceProfileSchema = z.object({
  name: z.string().trim().min(1, "Business name is required.").max(160),
  address: optionalText(500),
  email: optionalEmail(),
  phone: optionalText(40),
  website: optionalText(200),
  registrationNumber: optionalText(80),
  taxId: optionalText(80),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || isSafeUrlOrPath(v), "Enter a valid image URL or path."),
  bankName: optionalText(120),
  bankAccountName: optionalText(120),
  bankAccountNumber: optionalText(80),
  bankBranch: optionalText(120),
  bankSwift: optionalText(40),
  mobileMoney: optionalText(120),
  paymentReference: optionalText(200),
  paymentNotes: optionalText(1000),
  defaultCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a three-letter currency code."),
  defaultPaymentTerms: optionalText(200),
  defaultTaxRate: percentField("Tax rate must be between 0 and 100."),
  defaultNotes: optionalText(4000),
  defaultTerms: optionalText(4000),
  defaultWarranty: optionalText(2000),
  defaultDeliveryInfo: optionalText(2000),
});

export const paymentSchema = z.object({
  amount: decimalField(MAX_MONEY, "Enter a valid payment amount.", false),
  paidAt: invoiceDate,
  method: optionalText(80),
  reference: optionalText(120),
  note: optionalText(500),
});

export const sendInvoiceSchema = z.object({
  to: z.string().trim().email("Enter a valid email address.").max(160),
  subject: z.string().trim().min(1, "Subject is required.").max(200),
  message: optionalText(4000),
});

export type InvoiceInput = z.infer<typeof invoiceInputSchema>;
export type InvoiceItemInput = z.infer<typeof invoiceItemSchema>;
export type InvoiceChargeInput = z.infer<typeof invoiceChargeSchema>;
export type CustomerInput = z.infer<typeof customerSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type InvoiceProfileInput = z.infer<typeof invoiceProfileSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;
export type SendInvoiceInput = z.infer<typeof sendInvoiceSchema>;
