import LegalPage from "../legal-page";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Terms of Service",
  description:
    "Terms governing use of the ADAPT Technologies website and services under ADAPT Group of Companies.",
  path: "/terms",
});

export default function TermsPage() {
  return <LegalPage slug="terms" eyebrow="Legal" title="Terms of Service" />;
}
