import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PageTracker } from "@/components/analytics/PageTracker";
import { AnalyticsScripts } from "@/components/analytics/AnalyticsScripts";
import { getAllSettings, type SiteContent } from "@/lib/settings";
import { SITE_DESCRIPTION } from "@/lib/seo";
import { siteUrl } from "@/lib/env";

const fontSans = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-sans",
  display: "swap",
});

const fontDisplay = localFont({
  src: "./fonts/space-grotesk-latin.woff2",
  weight: "300 700",
  variable: "--font-display",
  display: "swap",
});

const fontMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "100 800",
  variable: "--font-mono",
  display: "swap",
});

const googleVerification = process.env.GOOGLE_SITE_VERIFICATION;
const bingVerification = process.env.BING_SITE_VERIFICATION;

export const metadata: Metadata = {
  title: {
    default: "ADAPT Technologies | ADAPT Group of Companies",
    template: "%s | ADAPT Technologies",
  },
  description: SITE_DESCRIPTION,
  metadataBase: new URL(siteUrl()),
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    title: "ADAPT Technologies | ADAPT Group of Companies",
    description: SITE_DESCRIPTION,
    siteName: "ADAPT Group of Companies",
    locale: "en_ZA",
    type: "website",
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "ADAPT Technologies — technology division of ADAPT Group of Companies" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ADAPT Technologies | ADAPT Group of Companies",
    description: SITE_DESCRIPTION,
    images: ["/og-default.png"],
  },
  verification: {
    ...(googleVerification ? { google: googleVerification } : {}),
    ...(bingVerification ? { other: { "msvalidate.01": bingVerification } } : {}),
  },
};

function structuredData(settings: SiteContent, base: string) {
  const parentId = `${base}/#adapt-group`;
  const techId = `${base}/#organization`;
  const websiteId = `${base}/#website`;
  const socials = Object.values(settings.social).filter((url) => /^https?:\/\//.test(url));
  const parentName = "ADAPT Group of Companies";

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": parentId,
        name: parentName,
        alternateName: ["ADAPT Group", "ADAPT Group Lesotho"],
        url: base,
        logo: `${base}/favicon.svg`,
        description: "ADAPT Group of Companies is a Lesotho-based parent organisation building African technology ventures. ADAPT Technologies is its technology division.",
        email: settings.company.email,
        address: {
          "@type": "PostalAddress",
          addressCountry: "LS",
        },
        areaServed: ["Lesotho", "Africa"],
        founder: {
          "@type": "Person",
          name: settings.founder.name,
          jobTitle: settings.founder.title,
          email: settings.founder.email,
        },
        subOrganization: { "@id": techId },
        ...(socials.length > 0 ? { sameAs: socials } : {}),
      },
      {
        "@type": "Organization",
        "@id": techId,
        name: settings.company.name,
        alternateName: ["ADAPT Technologies Lesotho", "ADAPT Tech"],
        url: base,
        logo: `${base}/favicon.svg`,
        description: SITE_DESCRIPTION,
        email: settings.company.email,
        address: {
          "@type": "PostalAddress",
          addressCountry: "LS",
        },
        areaServed: ["Lesotho", "Africa"],
        parentOrganization: { "@id": parentId },
        founder: {
          "@type": "Person",
          name: settings.founder.name,
          jobTitle: settings.founder.title,
          email: settings.founder.email,
        },
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer service",
            email: settings.contact.email,
            availableLanguage: ["English"],
          },
        ],
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: base,
        name: `${settings.company.name} | ${parentName}`,
        alternateName: parentName,
        description: SITE_DESCRIPTION,
        inLanguage: "en",
        publisher: { "@id": parentId },
        about: [{ "@id": parentId }, { "@id": techId }],
      },
    ],
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const settings = await getAllSettings();
  const jsonLd = JSON.stringify(structuredData(settings, siteUrl())).replace(/</g, "\\u003c");
  return (
    <html lang="en" className={`${fontSans.variable} ${fontDisplay.variable} ${fontMono.variable}`}>
      <body className="min-h-screen flex flex-col bg-ink-950">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
        <AnalyticsScripts settings={settings} />
        <SiteHeader settings={settings} />
        <main className="flex-1">{children}</main>
        <SiteFooter settings={settings} />
        <PageTracker />
      </body>
    </html>
  );
}