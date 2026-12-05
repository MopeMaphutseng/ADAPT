"use client";

import { useMemo, useState } from "react";
import type { Achievement } from "@prisma/client";
import { AchievementCard } from "@/components/ui/Cards";
import { ACHIEVEMENT_CATEGORIES } from "@/lib/constants";

const PER_PAGE = 12;

export function AchievementsExplorer({ achievements }: { achievements: Achievement[] }) {
  const [category, setCategory] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () =>
      category
        ? achievements.filter((achievement) => achievement.category === category)
        : achievements,
    [achievements, category],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  const years = Array.from(
    new Set(visible.map((achievement) => new Date(achievement.occurredOn).getFullYear())),
  ).sort((a, b) => b - a);

  const chooseCategory = (next: string | null) => {
    setCategory(next);
    setPage(1);
  };

  return (
    <div className="container-page">
      <div className="mb-8 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => chooseCategory(null)}
          className={!category ? "chip !border-accent-500 !text-accent-300" : "chip hover:border-slate-500"}
        >
          All
        </button>
        {ACHIEVEMENT_CATEGORIES.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => chooseCategory(item.value)}
            className={
              category === item.value
                ? "chip !border-accent-500 !text-accent-300"
                : "chip hover:border-slate-500"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length > 0 ? (
        <>
          {years.map((year) => (
            <div key={year} className="mb-10">
              <div className="mb-6 flex items-center gap-4">
                <h2 className="font-mono text-xl font-bold text-white">{year}</h2>
                <div className="h-px flex-1 bg-slate-800" />
              </div>
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {visible
                  .filter(
                    (achievement) => new Date(achievement.occurredOn).getFullYear() === year,
                  )
                  .map((achievement) => (
                    <AchievementCard key={achievement.id} achievement={achievement} />
                  ))}
              </div>
            </div>
          ))}
        </>
      ) : (
        <div className="card text-center !py-16">
          <p className="text-slate-400">No achievements published in this timeline yet.</p>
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
