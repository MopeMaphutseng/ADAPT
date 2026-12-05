"use client";

import { useMemo, useState } from "react";
import type { Project } from "@prisma/client";
import { ProjectCard } from "@/components/ui/Cards";

const PER_PAGE = 9;
const VISIBLE_STATUSES = [
  "IDEA",
  "RESEARCH",
  "PROTOTYPE",
  "DEVELOPMENT",
  "TESTING",
  "BETA",
  "PRODUCTION",
  "COMPLETED",
];

export function ProjectsExplorer({ projects }: { projects: Project[] }) {
  const [status, setStatus] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () => (status ? projects.filter((project) => project.status === status) : projects),
    [projects, status],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  const chooseStatus = (next: string | null) => {
    setStatus(next);
    setPage(1);
  };

  return (
    <div className="container-page">
      <div className="mb-8 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => chooseStatus(null)}
          className={!status ? "chip !border-accent-500 !text-accent-300" : "chip hover:border-slate-500"}
        >
          All
        </button>
        {VISIBLE_STATUSES.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => chooseStatus(value)}
            className={
              status === value ? "chip !border-accent-500 !text-accent-300" : "chip hover:border-slate-500"
            }
          >
            {value.charAt(0) + value.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {visible.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      ) : (
        <div className="card text-center !py-16">
          <p className="text-slate-400">No projects in this view yet. Check back soon.</p>
        </div>
      )}

      {totalPages > 1 ? (
        <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-2">
          {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
            <button
              key={pageNumber}
              type="button"
              onClick={() => setPage(pageNumber)}
              aria-current={pageNumber === currentPage ? "page" : undefined}
              className={`flex h-10 w-10 items-center justify-center rounded-lg text-sm font-semibold transition-colors ${
                pageNumber === currentPage
                  ? "bg-accent-500 text-white"
                  : "border border-slate-700 text-slate-300 hover:border-accent-500"
              }`}
            >
              {pageNumber}
            </button>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
