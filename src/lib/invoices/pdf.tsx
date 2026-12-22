import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
} from "@react-pdf/renderer";
import type { InvoiceDetail, InvoiceProfileDto } from "@/lib/invoices/dto";
import { formatMoney, toCents } from "@/lib/invoices/money";
import { ensurePdfStandardFonts } from "@/lib/pdf/standard-fonts";

ensurePdfStandardFonts();

const COLORS = {
  ink: "#0f172a",
  muted: "#5b6472",
  line: "#dbe1ea",
  soft: "#f5f7fa",
  accent: "#0e7490",
  accentSoft: "#e6f4f7",
  white: "#ffffff",
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 64,
    paddingHorizontal: 40,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: COLORS.ink,
    lineHeight: 1.4,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 2,
    borderBottomColor: COLORS.accent,
    paddingBottom: 14,
    marginBottom: 18,
  },
  brandBlock: { flexDirection: "row", alignItems: "flex-start", maxWidth: "58%" },
  logo: { width: 54, height: 54, objectFit: "contain", marginRight: 12 },
  brandName: { fontSize: 15, fontFamily: "Helvetica-Bold", color: COLORS.ink },
  brandMeta: { fontSize: 8, color: COLORS.muted, marginTop: 2 },
  docBlock: { alignItems: "flex-end" },
  docTitle: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 2,
    color: COLORS.accent,
  },
  docNumber: { fontSize: 10, fontFamily: "Helvetica-Bold", marginTop: 2 },
  metaGrid: { marginTop: 8, width: 190 },
  metaRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 2 },
  metaLabel: { color: COLORS.muted },
  metaValue: { fontFamily: "Helvetica-Bold" },
  partiesRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 16 },
  partyBlock: { width: "48%" },
  sectionLabel: {
    fontSize: 7.5,
    letterSpacing: 1.2,
    color: COLORS.accent,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  partyName: { fontFamily: "Helvetica-Bold", fontSize: 10, marginBottom: 1 },
  partyLine: { color: COLORS.muted },
  badge: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: COLORS.accentSoft,
    color: COLORS.accent,
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1,
  },
  table: { marginTop: 4 },
  tableHead: {
    flexDirection: "row",
    backgroundColor: COLORS.ink,
    color: COLORS.white,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 2,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.line,
  },
  tableRowAlt: { backgroundColor: COLORS.soft },
  colIndex: { width: "5%", color: COLORS.muted },
  colDesc: { width: "41%" },
  colQty: { width: "9%", textAlign: "right" },
  colUnit: { width: "14%", textAlign: "right" },
  colDisc: { width: "11%", textAlign: "right" },
  colTax: { width: "9%", textAlign: "right" },
  colAmount: { width: "11%", textAlign: "right" },
  headText: { fontSize: 7.5, fontFamily: "Helvetica-Bold", letterSpacing: 0.6 },
  itemDesc: { fontFamily: "Helvetica-Bold" },
  itemNote: { color: COLORS.muted, fontSize: 7.5 },
  totalsWrap: { flexDirection: "row", justifyContent: "space-between", marginTop: 16 },
  totalsLeft: { width: "52%" },
  totalsRight: { width: "42%" },
  totalsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
  },
  totalsLabel: { color: COLORS.muted },
  totalsValue: { fontFamily: "Helvetica-Bold" },
  grandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 5,
    paddingVertical: 7,
    paddingHorizontal: 8,
    backgroundColor: COLORS.accentSoft,
    borderRadius: 3,
  },
  grandLabel: { fontFamily: "Helvetica-Bold", color: COLORS.accent, fontSize: 10 },
  grandValue: { fontFamily: "Helvetica-Bold", color: COLORS.accent, fontSize: 11 },
  balanceDue: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: COLORS.accent,
    borderRadius: 3,
  },
  block: { marginTop: 12, width: "52%" },
  blockTitle: {
    fontSize: 7.5,
    letterSpacing: 1,
    fontFamily: "Helvetica-Bold",
    color: COLORS.accent,
    marginBottom: 3,
  },
  blockText: { color: COLORS.muted },
  footer: {
    position: "absolute",
    bottom: 28,
    left: 40,
    right: 40,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.line,
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    color: COLORS.muted,
    fontSize: 7,
  },
});

function trimDecimal(value: string): string {
  return value.includes(".") ? value.replace(/0+$/, "").replace(/\.$/, "") : value;
}

function docDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

export function statusLabel(status: string): string {
  switch (status) {
    case "DRAFT":
      return "DRAFT";
    case "SENT":
      return "AWAITING PAYMENT";
    case "PARTIALLY_PAID":
      return "PARTIALLY PAID";
    case "PAID":
      return "PAID";
    case "OVERDUE":
      return "OVERDUE";
    case "CANCELLED":
      return "CANCELLED";
    default:
      return status.replace(/_/g, " ");
  }
}

interface InvoiceDocumentProps {
  invoice: InvoiceDetail;
  logoUrl?: string | null;
  paymentDetails?: string | null;
}

export function InvoiceDocument({ invoice, logoUrl, paymentDetails }: InvoiceDocumentProps) {
  const cur = invoice.currency;
  const money = (cents: number) => formatMoney(cents, cur);
  const logo = logoUrl ?? invoice.business.logoUrl;
  const details = paymentDetails ?? invoice.paymentInstructions;

  return (
    <Document
      title={`${invoice.number} - Invoice`}
      author={invoice.business.name}
      subject={`Invoice ${invoice.number}`}
      creator={invoice.business.name}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.headerRow} fixed>
          <View style={styles.brandBlock}>
            {logo ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={logo} style={styles.logo} />
            ) : null}
            <View>
              <Text style={styles.brandName}>{invoice.business.name}</Text>
              {invoice.business.address ? (
                <Text style={styles.brandMeta}>{invoice.business.address}</Text>
              ) : null}
              <Text style={styles.brandMeta}>
                {[invoice.business.email, invoice.business.phone, invoice.business.website]
                  .filter(Boolean)
                  .join("  |  ")}
              </Text>
              {invoice.business.registrationNumber || invoice.business.taxId ? (
                <Text style={styles.brandMeta}>
                  {[
                    invoice.business.registrationNumber
                      ? `Reg: ${invoice.business.registrationNumber}`
                      : null,
                    invoice.business.taxId ? `Tax ID: ${invoice.business.taxId}` : null,
                  ]
                    .filter(Boolean)
                    .join("   ")}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={styles.docBlock}>
            <Text style={styles.docTitle}>INVOICE</Text>
            <Text style={styles.docNumber}>{invoice.number}</Text>
            <View style={styles.metaGrid}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Issued</Text>
                <Text style={styles.metaValue}>{docDate(invoice.issueDate)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Due</Text>
                <Text style={styles.metaValue}>{docDate(invoice.dueDate)}</Text>
              </View>
              {invoice.poNumber ? (
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>PO number</Text>
                  <Text style={styles.metaValue}>{invoice.poNumber}</Text>
                </View>
              ) : null}
              {invoice.customerRef ? (
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Reference</Text>
                  <Text style={styles.metaValue}>{invoice.customerRef}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.badge}>{statusLabel(invoice.effectiveStatus)}</Text>
          </View>
        </View>

        <View style={styles.partiesRow}>
          <View style={styles.partyBlock}>
            <Text style={styles.sectionLabel}>BILLED TO</Text>
            <Text style={styles.partyName}>
              {invoice.customer.company || invoice.customer.name}
            </Text>
            {invoice.customer.company && invoice.customer.name !== invoice.customer.company ? (
              <Text style={styles.partyLine}>Attn: {invoice.customer.name}</Text>
            ) : null}
            {invoice.customer.contactPerson ? (
              <Text style={styles.partyLine}>{invoice.customer.contactPerson}</Text>
            ) : null}
            {invoice.customer.billingAddress ? (
              <Text style={styles.partyLine}>{invoice.customer.billingAddress}</Text>
            ) : null}
            {invoice.customer.email ? <Text style={styles.partyLine}>{invoice.customer.email}</Text> : null}
            {invoice.customer.phone ? <Text style={styles.partyLine}>{invoice.customer.phone}</Text> : null}
            {invoice.customer.reference ? (
              <Text style={styles.partyLine}>Customer ref: {invoice.customer.reference}</Text>
            ) : null}
          </View>
          <View style={styles.partyBlock}>
            <Text style={styles.sectionLabel}>INVOICE DETAILS</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Currency</Text>
              <Text style={styles.metaValue}>{cur}</Text>
            </View>
            {invoice.paymentTerms ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Terms</Text>
                <Text style={styles.metaValue}>{invoice.paymentTerms}</Text>
              </View>
            ) : null}
            {invoice.deliveryInfo ? (
              <Text style={[styles.partyLine, { marginTop: 4 }]}>{invoice.deliveryInfo}</Text>
            ) : null}
            {invoice.notes ? (
              <Text style={[styles.partyLine, { marginTop: 4 }]}>{invoice.notes}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHead} fixed>
            <Text style={[styles.colIndex, styles.headText]}>#</Text>
            <Text style={[styles.colDesc, styles.headText]}>DESCRIPTION</Text>
            <Text style={[styles.colQty, styles.headText]}>QTY</Text>
            <Text style={[styles.colUnit, styles.headText]}>UNIT PRICE</Text>
            <Text style={[styles.colDisc, styles.headText]}>DISCOUNT</Text>
            <Text style={[styles.colTax, styles.headText]}>TAX</Text>
            <Text style={[styles.colAmount, styles.headText]}>AMOUNT</Text>
          </View>
          {invoice.items.map((item, index) => (
            <View
              key={item.id}
              style={index % 2 === 1 ? [styles.tableRow, styles.tableRowAlt] : styles.tableRow}
              wrap={false}
            >
              <Text style={styles.colIndex}>{index + 1}</Text>
              <Text style={styles.colDesc}>
                <Text style={styles.itemDesc}>{item.description}</Text>
              </Text>
              <Text style={styles.colQty}>{trimDecimal(item.quantity)}</Text>
              <Text style={styles.colUnit}>{money(toCents(item.unitPrice))}</Text>
              <Text style={styles.colDisc}>
                {item.lineDiscountCents > 0 ? money(item.lineDiscountCents) : "-"}
              </Text>
              <Text style={styles.colTax}>
                {item.lineTaxCents > 0 ? money(item.lineTaxCents) : "-"}
              </Text>
              <Text style={styles.colAmount}>{money(item.lineTotalCents)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totalsWrap}>
          <View style={styles.totalsLeft}>
            {details || invoice.terms || invoice.warranty ? (
              <View style={styles.block}>
                {details ? (
                  <>
                    <Text style={styles.blockTitle}>PAYMENT DETAILS</Text>
                    <Text style={styles.blockText}>{details}</Text>
                  </>
                ) : null}
                {invoice.terms ? (
                  <>
                    <Text style={[styles.blockTitle, { marginTop: 8 }]}>TERMS &amp; CONDITIONS</Text>
                    <Text style={styles.blockText}>{invoice.terms}</Text>
                  </>
                ) : null}
                {invoice.warranty ? (
                  <>
                    <Text style={[styles.blockTitle, { marginTop: 8 }]}>WARRANTY</Text>
                    <Text style={styles.blockText}>{invoice.warranty}</Text>
                  </>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.totalsRight}>
            {invoice.charges.length > 0 ? (
              <View style={{ marginBottom: 8 }}>
                <Text style={styles.blockTitle}>ADDITIONAL CHARGES</Text>
                {invoice.charges.map((charge) => (
                  <View key={charge.id} style={styles.totalsRow}>
                    <Text style={styles.totalsLabel}>
                      {charge.label}
                      {charge.taxable ? " (incl. tax)" : ""}
                    </Text>
                    <Text style={styles.totalsValue}>{money(charge.totalCents)}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Subtotal</Text>
              <Text style={styles.totalsValue}>{money(invoice.totals.subtotalCents)}</Text>
            </View>
            {invoice.totals.discountTotalCents > 0 ? (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Discounts</Text>
                <Text style={styles.totalsValue}>
                  -{money(invoice.totals.discountTotalCents)}
                </Text>
              </View>
            ) : null}
            {invoice.totals.chargesTotalCents > 0 ? (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Charges</Text>
                <Text style={styles.totalsValue}>{money(invoice.totals.chargesTotalCents)}</Text>
              </View>
            ) : null}
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Tax</Text>
              <Text style={styles.totalsValue}>{money(invoice.totals.taxTotalCents)}</Text>
            </View>
            <View style={styles.grandRow}>
              <Text style={styles.grandLabel}>TOTAL</Text>
              <Text style={styles.grandValue}>{money(invoice.totals.totalCents)}</Text>
            </View>
            {invoice.totals.amountPaidCents > 0 ? (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Amount paid</Text>
                <Text style={styles.totalsValue}>
                  -{money(invoice.totals.amountPaidCents)}
                </Text>
              </View>
            ) : null}
            {invoice.totals.amountPaidCents > 0 ? (
              <View style={styles.balanceDue}>
                <Text style={styles.grandLabel}>BALANCE DUE</Text>
                <Text style={styles.grandValue}>{money(invoice.totals.balanceCents)}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text>
            {invoice.business.name}
            {invoice.business.email ? `  |  ${invoice.business.email}` : ""}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `${invoice.number}  |  Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}

interface ReceiptDocumentProps {
  invoice: InvoiceDetail;
  logoUrl?: string | null;
}

export function ReceiptDocument({ invoice, logoUrl }: ReceiptDocumentProps) {
  const cur = invoice.currency;
  const money = (cents: number) => formatMoney(cents, cur);
  const logo = logoUrl ?? invoice.business.logoUrl;

  return (
    <Document
      title={`${invoice.number} - Receipt`}
      author={invoice.business.name}
      subject={`Receipt for invoice ${invoice.number}`}
      creator={invoice.business.name}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.headerRow}>
          <View style={styles.brandBlock}>
            {logo ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={logo} style={styles.logo} />
            ) : null}
            <View>
              <Text style={styles.brandName}>{invoice.business.name}</Text>
              {invoice.business.address ? (
                <Text style={styles.brandMeta}>{invoice.business.address}</Text>
              ) : null}
              <Text style={styles.brandMeta}>
                {[invoice.business.email, invoice.business.phone, invoice.business.website]
                  .filter(Boolean)
                  .join("  |  ")}
              </Text>
            </View>
          </View>
          <View style={styles.docBlock}>
            <Text style={styles.docTitle}>RECEIPT</Text>
            <Text style={styles.docNumber}>{invoice.number}</Text>
            <View style={styles.metaGrid}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Invoice date</Text>
                <Text style={styles.metaValue}>{docDate(invoice.issueDate)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Receipt date</Text>
                <Text style={styles.metaValue}>{docDate(new Date().toISOString())}</Text>
              </View>
            </View>
            <Text style={styles.badge}>PAYMENT RECEIPT</Text>
          </View>
        </View>

        <View style={styles.partiesRow}>
          <View style={styles.partyBlock}>
            <Text style={styles.sectionLabel}>RECEIVED FROM</Text>
            <Text style={styles.partyName}>
              {invoice.customer.company || invoice.customer.name}
            </Text>
            {invoice.customer.email ? <Text style={styles.partyLine}>{invoice.customer.email}</Text> : null}
            {invoice.customer.phone ? <Text style={styles.partyLine}>{invoice.customer.phone}</Text> : null}
            {invoice.customer.billingAddress ? (
              <Text style={styles.partyLine}>{invoice.customer.billingAddress}</Text>
            ) : null}
          </View>
          <View style={styles.partyBlock}>
            <Text style={styles.sectionLabel}>SUMMARY</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Invoice total</Text>
              <Text style={styles.metaValue}>{money(invoice.totals.totalCents)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Total paid</Text>
              <Text style={styles.metaValue}>{money(invoice.totals.amountPaidCents)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Balance</Text>
              <Text style={styles.metaValue}>{money(invoice.totals.balanceCents)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHead}>
            <Text style={[styles.colIndex, styles.headText]}>#</Text>
            <Text style={[styles.colDesc, styles.headText]}>PAYMENT</Text>
            <Text style={[styles.colQty, styles.headText]}>METHOD</Text>
            <Text style={[styles.colDesc, styles.headText]}>REFERENCE</Text>
            <Text style={[styles.colAmount, styles.headText]}>AMOUNT</Text>
          </View>
          {invoice.payments.map((payment, index) => (
            <View
              key={payment.id}
              style={index % 2 === 1 ? [styles.tableRow, styles.tableRowAlt] : styles.tableRow}
            >
              <Text style={styles.colIndex}>{index + 1}</Text>
              <Text style={styles.colDesc}>{docDate(payment.paidAt)}</Text>
              <Text style={styles.colQty}>{payment.method ?? "-"}</Text>
              <Text style={styles.colDesc}>{payment.reference ?? "-"}</Text>
              <Text style={styles.colAmount}>{money(payment.amountCents)}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.totalsWrap, { justifyContent: "flex-end" }]}>
          <View style={styles.totalsRight}>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Invoice total</Text>
              <Text style={styles.totalsValue}>{money(invoice.totals.totalCents)}</Text>
            </View>
            <View style={styles.grandRow}>
              <Text style={styles.grandLabel}>AMOUNT PAID</Text>
              <Text style={styles.grandValue}>{money(invoice.totals.amountPaidCents)}</Text>
            </View>
            <View style={styles.balanceDue}>
              <Text style={styles.grandLabel}>BALANCE</Text>
              <Text style={styles.grandValue}>{money(invoice.totals.balanceCents)}</Text>
            </View>
          </View>
        </View>

        {invoice.business.email ? (
          <Text style={[styles.blockText, { marginTop: 18 }]}>
            Thank you for your business. For any questions about this receipt, contact{" "}
            {invoice.business.email}.
          </Text>
        ) : null}

        <View style={styles.footer} fixed>
          <Text>
            {invoice.business.name}
            {invoice.business.registrationNumber ? `  |  Reg: ${invoice.business.registrationNumber}` : ""}
          </Text>
          <Text>{invoice.number}</Text>
        </View>
      </Page>
    </Document>
  );
}

export function invoiceProfileLogo(profile: InvoiceProfileDto): string | null {
  return profile.logoUrl;
}
