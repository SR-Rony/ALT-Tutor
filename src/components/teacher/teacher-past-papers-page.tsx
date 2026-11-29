"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, RefreshCw } from "lucide-react";
import { AdminIconAction } from "@/components/admin/shared/admin-icon-action";
import { PageHeader, PageLoader } from "@/components/shared";
import { ROUTES } from "@/constants";
import { useTeacherPastPapers, useTeacherSubjectsTree } from "@/hooks";
import { normalizeAccessBadge, tierLabel } from "@/lib/access-tier";
import { comparePastPapers } from "@/lib/past-paper-sort";
import type { ApiError } from "@/types";
import { cn } from "@/utils";

function sourceLabel(type: string) {
  if (type === "PDF") return "PDF";
  if (type === "HYBRID") return "Hybrid";
  return "Interactive";
}

export function TeacherPastPapersPage() {
  const { data: tree = [], isLoading: treeLoading } = useTeacherSubjectsTree();
  const programs = useMemo(() => {
    return tree.flatMap((category) =>
      (category.subjects ?? []).flatMap((subject) =>
        (subject.programs ?? []).map((program) => ({
          ...program,
          subjectName: subject.name,
          categoryName: category.name,
        }))
      )
    );
  }, [tree]);

  const [programId, setProgramId] = useState("");
  const effectiveProgramId = programId || programs[0]?.id || "";
  const selected = programs.find((p) => p.id === effectiveProgramId);

  const { data, isLoading, error, refetch, isFetching } = useTeacherPastPapers(
    effectiveProgramId || undefined
  );
  const papers = useMemo(() => data?.papers ?? [], [data?.papers]);

  const papersByYear = useMemo(() => {
    const map = new Map<number, typeof papers>();
    for (const paper of papers) {
      if (!map.has(paper.year)) map.set(paper.year, []);
      map.get(paper.year)!.push(paper);
    }
    return [...map.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([yr, yearPapers]) => [yr, [...yearPapers].sort(comparePastPapers)] as const);
  }, [papers]);

  if (treeLoading && programs.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Past Papers"
          description="Read-only archive for your assigned programs."
          className="mb-0"
        />
        <PageLoader label="Loading subjects..." />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
      <div className="border-b border-border px-5 py-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <PageHeader
            title="Past Papers"
            description="Archive papers for programs you’re assigned to (or linked via your courses). Create and publish stay with Admin."
            className="mb-0"
          />
          <AdminIconAction
            label="Refresh"
            icon={RefreshCw}
            tone="primary"
            disabled={isFetching || !effectiveProgramId}
            onClick={() => void refetch()}
            className={isFetching ? "animate-spin" : undefined}
          />
        </div>

        {programs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
            No assigned subjects yet. Ask an admin to assign you under My Subjects, or link a program
            from one of your courses.
          </p>
        ) : (
          <label className="block max-w-md space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Program
            </span>
            <select
              value={effectiveProgramId}
              onChange={(e) => setProgramId(e.target.value)}
              className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
            >
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.categoryName} · {p.subjectName} · {p.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {selected ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Student hub:{" "}
            <Link
              href={ROUTES.subjectResource(selected.slug, "past-papers")}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              target="_blank"
            >
              /subjects/{selected.slug}/past-papers
              <ExternalLink className="h-3 w-3" aria-hidden />
            </Link>
          </p>
        ) : null}

        {error ? (
          <p className="mt-2 text-sm text-accent">
            {(error as unknown as ApiError)?.message || "Failed to load past papers"}
          </p>
        ) : null}
      </div>

      <div className="space-y-6 p-5">
        {!effectiveProgramId ? null : isLoading ? (
          <PageLoader label="Loading past papers..." className="min-h-[160px]" />
        ) : papers.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No past papers for this program yet.
          </p>
        ) : (
          papersByYear.map(([year, yearPapers]) => (
            <div key={year}>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
                {year}
              </h3>
              <div className="space-y-3">
                {yearPapers.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3",
                      !item.isActive && "border-dashed opacity-70"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-foreground">{item.title}</p>
                        <span className="rounded-md bg-primary-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                          {item.paperCode}
                        </span>
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                          {sourceLabel(item.sourceType)}
                        </span>
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                          {tierLabel(normalizeAccessBadge(item.accessTier))}
                        </span>
                        {item.isPublished ? (
                          <span className="rounded-md bg-[#ecfdf3] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-green)]">
                            Published
                          </span>
                        ) : (
                          <span className="rounded-md bg-[#fff8ef] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#9a3412]">
                            Draft
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.session} · {item.totalQuestions}Q · {item.totalMarks} marks ·{" "}
                        {item.durationMin} min · {item.slug}
                      </p>
                    </div>
                    {selected && item.isPublished ? (
                      <Link
                        href={ROUTES.subjectPastPaper(selected.slug, item.slug)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        target="_blank"
                      >
                        Open student view
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Draft — not on student hub
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
