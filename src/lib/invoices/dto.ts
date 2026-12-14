// Serialised invoice shapes returned by the admin API and consumed by the UI.
// Pure types (no server imports) so client components can use them directly.

export type InvoiceStatus = "DRAFT" | "SENT" | "PARTIALLY_PAID" | "PAID" | "CANCELLED";
export type EffectiveStatus = InvoiceStatus | "OVERDUE";

export interface InvoiceListRow {
  id: string;
  number: string;
  status: InvoiceStatus;
  effectiveStatus: EffectiveStatus;
  currency: string;
  issueDate: string;
  dueDate: string;
  customerName: string;
  customerCompany: string | null;
  totalCents: number;
  amountPaidCents: number;
  balanceCents: number;
  createdAt: string;
}

export interface InvoiceStats {
  counts: {
    all: number;
    draft: number;
    sent: number;
    partiallyPaid: number;
    paid: number;
    overdue: number;
    cancelled: number;
  };
  totals: {
    invoicedCents: number;
    outstandingCents: number;
    overdueCents: number;
    paidCents: number;
  };
}

export interface InvoiceItemDto {
  id: string;
  productId: string | null;
  description: string;
  quantity: string;
  unitPrice: string;
  discountType: "NONE" | "PERCENT" | "FIXED";
  discountValue: string;
  taxRate: string;
  lineSubtotalCents: number;
  lineDiscountCents: number;
  lineTaxCents: number;
  lineTotalCents: number;
}

export interface InvoiceChargeDto {
  id: string;
  label: string;
  type: "FIXED" | "PERCENT";
  value: string;
  taxable: boolean;
  taxRate: string;
  amountCents: number;
  taxAmountCents: number;
  totalCents: number;
}

export interface PaymentDto {
  id: string;
  amountCents: number;
  paidAt: string;
  method: string | null;
  reference: string | null;
  note: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface InvoiceEventDto {
  id: string;
  action: string;
  detail: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface InvoiceCustomerDto {
  name: string;
  company: string | null;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  billingAddress: string | null;
  reference: string | null;
}

export interface InvoiceBusinessDto {
  name: string;
  address: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  registrationNumber: string | null;
  taxId: string | null;
  logoUrl: string | null;
}

export interface InvoiceDetail {
  id: string;
  number: string;
  status: InvoiceStatus;
  effectiveStatus: EffectiveStatus;
  currency: string;
  issueDate: string;
  dueDate: string;
  paymentTerms: string | null;
  customerId: string | null;
  customerRef: string | null;
  poNumber: string | null;
  customer: InvoiceCustomerDto;
  business: InvoiceBusinessDto;
  notes: string | null;
  paymentInstructions: string | null;
  terms: string | null;
  warranty: string | null;
  deliveryInfo: string | null;
  items: InvoiceItemDto[];
  charges: InvoiceChargeDto[];
  payments: PaymentDto[];
  events: InvoiceEventDto[];
  totals: {
    subtotalCents: number;
    discountTotalCents: number;
    subtotalAfterDiscountsCents: number;
    chargesTotalCents: number;
    taxTotalCents: number;
    totalCents: number;
    amountPaidCents: number;
    balanceCents: number;
    overpaidCents: number;
  };
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
}

export interface CustomerDto {
  id: string;
  name: string;
  company: string | null;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  billingAddress: string | null;
  reference: string | null;
  notes: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDto {
  id: string;
  name: string;
  description: string | null;
  sku: string | null;
  unitPrice: string;
  unitPriceCents: number;
  category: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceProfileDto {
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
  defaultTaxRate: string;
  defaultNotes: string | null;
  defaultTerms: string | null;
  defaultWarranty: string | null;
  defaultDeliveryInfo: string | null;
}
