import { prisma } from "@/lib/db";
import { buildMetadata } from "@/lib/seo";
import { PageHero } from "@/components/ui/Section";
import { ProjectsExplorer } from "@/components/projects/ProjectsExplorer";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: "Projects & Products",
  description:
    "Explore the products and projects being built at ADAPT Technologies — AI platforms, embedded systems, robotics, cybersecurity, agricultural technology and more.",
  path: "/projects",
});

export default async function ProjectsPage() {
  const projects = await prisma.project.findMany({
    where: {
      published: true,
      OR: [{ publishedAt: null }, { publishedAt: { lte: new Date() } }],
    },
    orderBy: [{ featured: "desc" }, { order: "asc" }, { updatedAt: "desc" }],
  });

  return (
    <>
      <PageHero
        eyebrow="Projects & Products"
        title="Technology in the making"
        lead="A dynamic portfolio of intelligent software, hardware and engineering systems under development at ADAPT Technologies."
      />

      <section className="section pt-12">
        <ProjectsExplorer projects={projects} />
      </section>
    </>
  );
}
