import React from "react";
import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import type { ProposalDetailDto } from "@/lib/proposals/dto";
import { getProposalTheme } from "@/lib/proposals/themes";
import { ensurePdfStandardFonts } from "@/lib/pdf/standard-fonts";

ensurePdfStandardFonts();

function isHeading(text: string): boolean {
  return /^(WHAT WE CAN DELIVER|WHY ADAPT TECHNOLOGIES|PROPOSED NEXT STEPS|WHY THIS MATTERS|OUR APPROACH|SCOPE|DELIVERABLES|NEXT STEPS|WAY FORWARD|TIMELINE|PLAN)$/i.test(
    text.trim(),
  );
}

export function ProposalDocument({
  detail,
  logoUrl,
}: {
  detail: ProposalDetailDto;
  logoUrl?: string;
}) {
  const theme = getProposalTheme(detail.theme);
  const styles = StyleSheet.create({
    page: {
      paddingTop: 40,
      paddingBottom: 64,
      paddingHorizontal: 44,
      fontFamily: "Helvetica",
      fontSize: 9.5,
      lineHeight: 1.5,
      color: theme.ink,
    },
    band: { height: 5, backgroundColor: theme.accent, marginBottom: 14 },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      borderBottomWidth: 2,
      borderBottomColor: theme.accent,
      paddingBottom: 14,
      marginBottom: 18,
    },
    brand: { flexDirection: "row", alignItems: "flex-start", maxWidth: "60%" },
    logo: { width: 52, height: 52, objectFit: "contain", marginRight: 12 },
    brandName: { fontSize: 14, fontFamily: "Helvetica-Bold", color: theme.ink },
    brandMeta: { fontSize: 8, color: theme.ink, opacity: 0.7, marginTop: 2 },
    docBlock: { alignItems: "flex-end" },
    docTitle: {
      fontSize: 19,
      fontFamily: "Helvetica-Bold",
      letterSpacing: 1.6,
      color: theme.accent,
    },
    docNumber: { fontSize: 9, color: theme.ink, opacity: 0.7, marginTop: 3 },
    meta: {
      flexDirection: "row",
      justifyContent: "space-between",
      backgroundColor: theme.soft,
      borderRadius: 3,
      padding: 10,
      marginBottom: 18,
    },
    metaCell: { width: "32%" },
    metaLabel: {
      fontSize: 7,
      color: theme.ink,
      opacity: 0.7,
      letterSpacing: 0.8,
      fontFamily: "Helvetica-Bold",
    },
    metaValue: { fontSize: 9, fontFamily: "Helvetica-Bold", marginTop: 2 },
    status: {
      alignSelf: "flex-start",
      backgroundColor: theme.accentSoft,
      color: theme.accent,
      fontSize: 7.5,
      fontFamily: "Helvetica-Bold",
      letterSpacing: 1,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 3,
      marginBottom: 14,
    },
    paragraph: { marginBottom: 9 },
    heading: {
      fontFamily: "Helvetica-Bold",
      fontSize: 8.5,
      letterSpacing: 1,
      color: theme.accent,
      marginTop: 12,
      marginBottom: 4,
    },
    footer: {
      position: "absolute",
      left: 44,
      right: 44,
      bottom: 28,
      borderTopWidth: 0.6,
      borderTopColor: theme.accent,
      paddingTop: 8,
      flexDirection: "row",
      justifyContent: "space-between",
      fontSize: 7.5,
      color: theme.ink,
      opacity: 0.7,
    },
  });

  const paragraphs = detail.fullText.split(/\n{2,}/).filter((p) => p.trim());

  return (
    <Document
      title={`Proposal ${detail.number} - ${detail.companyName}`}
      author={detail.senderName}
      subject={detail.subject}
      creator={detail.companyName}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.band} fixed />
        <View style={styles.header}>
          <View style={styles.brand}>
            {logoUrl ? React.createElement(Image, { src: logoUrl, style: styles.logo }) : null}
            <View>
              <Text style={styles.brandName}>{detail.senderName}</Text>
              <Text style={styles.brandMeta}>{detail.senderTitle}</Text>
              <Text style={styles.brandMeta}>{detail.companyName}</Text>
            </View>
          </View>
          <View style={styles.docBlock}>
            <Text style={styles.docTitle}>PROPOSAL</Text>
            <Text style={styles.docNumber}>{detail.number}</Text>
          </View>
        </View>

        <View style={styles.meta}>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>PREPARED FOR</Text>
            <Text style={styles.metaValue}>{detail.companyName}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>CONTACT</Text>
            <Text style={styles.metaValue}>{detail.contactName || detail.contactEmail}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>DATE</Text>
            <Text style={styles.metaValue}>
              {new Date(detail.createdAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                timeZone: "UTC",
              })}
            </Text>
          </View>
        </View>

        <Text style={styles.status}>{detail.status}</Text>

        {paragraphs.map((paragraph, index) => (
          <Text
            key={`${index}-${paragraph.slice(0, 24)}`}
            style={isHeading(paragraph) ? styles.heading : styles.paragraph}
          >
            {paragraph}
          </Text>
        ))}

        <View style={styles.footer} fixed>
          <Text>{detail.companyName} - {detail.senderName}</Text>
          <Text
            render={({ pageNumber, totalPages }) => `${detail.number} - ${pageNumber} / ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}
