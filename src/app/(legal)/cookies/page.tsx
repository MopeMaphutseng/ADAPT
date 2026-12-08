import LegalPage from "../legal-page";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Cookie Policy",
  description:
    "How cookies are used on the ADAPT Technologies website.",
  path: "/cookies",
});

export default function CookiesPage() {
  return <LegalPage slug="cookies" eyebrow="Legal" title="Cookie Policy" />;
}
