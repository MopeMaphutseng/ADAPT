import { prisma } from "@/lib/db";
import { buildMetadata } from "@/lib/seo";
import { PageHero } from "@/components/ui/Section";
import { AchievementsExplorer } from "@/components/achievements/AchievementsExplorer";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: "Achievements",
  description:
    "Monthly, quarterly and yearly milestones from ADAPT Technologies — prototypes, launches, partnerships and company news, published by the team.",
  path: "/achievements",
});

export default async function AchievementsPage() {
  const achievements = await prisma.achievement.findMany({
    where: {
      published: true,
      OR: [{ publishedAt: null }, { publishedAt: { lte: new Date() } }],
    },
    orderBy: [{ occurredOn: "desc" }, { featured: "desc" }],
  });

  return (
    <>
      <PageHero
        eyebrow="Achievements"
        title="Progress, documented"
        lead="ADAPT publishes real progress as it happens — development milestones, prototypes, product launches and partnerships."
      />

      <section className="section pt-12">
        <AchievementsExplorer achievements={achievements} />
      </section>
    </>
  );
}
