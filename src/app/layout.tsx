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
    default: "ADAPT Technologies",
    template: "%s | ADAPT Technologies",
  },
  description: SITE_DESCRIPTION,
  metadataBase: new URL(siteUrl()),
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    title: "ADAPT Technologies",
    description: SITE_DESCRIPTION,
    siteName: "ADAPT Technologies",
    locale: "en_ZA",
    type: "website",
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "ADAPT Technologies" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ADAPT Technologies",
    description: SITE_DESCRIPTION,
    images: ["/og-default.png"],
  },
  verification: {
    ...(googleVerification ? { google: googleVerification } : {}),
    ...(bingVerification ? { other: { "msvalidate.01": bingVerification } } : {}),
  },
};

function structuredData(settings: SiteContent, base: string) {
  const organizationId = `${base}/#organization`;
  const websiteId = `${base}/#website`;
  const socials = Object.values(settings.social).filter((url) => /^https?:\/\//.test(url));

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: settings.company.name,
        alternateName: "ADAPT Technologies Lesotho",
        url: base,
        logo: `${base}/favicon.svg`,
        description: SITE_DESCRIPTION,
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
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer service",
            email: settings.contact.email,
            availableLanguage: ["English"],
          },
        ],
        ...(socials.length > 0 ? { sameAs: socials } : {}),
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: base,
        name: settings.company.name,
        description: SITE_DESCRIPTION,
        inLanguage: "en",
        publisher: { "@id": organizationId },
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