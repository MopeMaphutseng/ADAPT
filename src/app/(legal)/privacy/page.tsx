import LegalPage from "../legal-page";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Privacy Policy",
  description:
    "ADAPT Group of Companies and ADAPT Technologies privacy policy.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return <LegalPage slug="privacy" eyebrow="Legal" title="Privacy Policy" />;
}
