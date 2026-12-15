"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Clock,
  FileText,
  HelpCircle,
  Layers,
  Lock,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants";
import { normalizeAccessBadge, tierBadgeClass, tierLabel } from "@/lib/access-tier";
import type { PracticeExamTemplate, PracticeExamType } from "@/types/practice-exam.types";
import { cn } from "@/utils";

type Props = {
  programSlug: string;
  category: PracticeExamType;
  templates: PracticeExamTemplate[];
  selectedChapter: string | null;
  selectedTopic: string | null;
  onSelectChapter: (chapter: string | null) => void;
  onSelectTopic: (topic: string | null) => void;
  emptyLabel: string;
  onUnlock: (template: PracticeExamTemplate) => void;
};

function naturalCompare(a: string, b: string) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function sortTemplates(list: PracticeExamTemplate[]) {
  return [...list].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return naturalCompare(a.title, b.title);
  });
}

function groupLabel(value: string | null | undefined, fallback = "General") {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

function PaperRowList({
  programSlug,
  papers,
  onUnlock,
}: {
  programSlug: string;
  papers: PracticeExamTemplate[];
  onUnlock: (template: PracticeExamTemplate) => void;
}) {
  const sorted = useMemo(() => sortTemplates(papers), [papers]);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {sorted.map((template) => {
        const locked = Boolean(template.locked);
        const badge = normalizeAccessBadge(template.accessTier);
        const takeHref = ROUTES.subjectPracticeExamTake(programSlug, template.slug);
        const isWritten = template.mode === "WRITTEN";
        const modeLabel = template.modeLabel ?? (isWritten ? "Written" : "MCQ");

        return (
          <article
            key={template.id}
            className="group flex h-full flex-col justify-between rounded-2xl border border-border/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.06)] transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_12px_28px_-14px_rgba(24,119,242,0.28)]"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                      isWritten ? "bg-[#eff6ff] text-[#1d4ed8]" : "bg-primary-muted text-primary"
                    )}
                  >
                    {modeLabel}
                  </span>
                  {isWritten ? (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {template.writtenStyle === "PER_QUESTION" ? "Per question" : "Full paper"}
                    </span>
                  ) : null}
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white",
                    tierBadgeClass(badge)
                  )}
                >
                  {badge !== "FREE" ? <Lock className="h-3 w-3" aria-hidden /> : null}
                  {tierLabel(badge)}
                </span>
              </div>

              <h4 className="mt-3.5 text-lg font-bold leading-snug text-foreground group-hover:text-primary">
                {template.title}
              </h4>

              {template.description ? (
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {template.description}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-1">
                  <HelpCircle className="h-3.5 w-3.5 text-primary/80" aria-hidden />
                  {template.totalQuestions} question{template.totalQuestions === 1 ? "" : "s"}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-1">
                  <Clock className="h-3.5 w-3.5 text-primary/80" aria-hidden />
                  {template.durationMin} mins
                </span>
                {template.passMarkPercent != null ? (
                  <span className="inline-flex items-center rounded-md bg-muted/60 px-2 py-1">
                    Pass {template.passMarkPercent}%
                  </span>
                ) : null}
              </div>
            </div>

            <div className="mt-5">
              {locked ? (
                <Button
                  type="button"
                  variant="outline"
                  size="pill"
                  className="w-full border-[#d4a017]/50 text-[#9a3412] hover:bg-[#fffbeb]"
                  onClick={() => onUnlock(template)}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden />
                  Unlock {tierLabel(badge)}
                </Button>
              ) : (
                <Button asChild size="pill" className="w-full font-semibold">
                  <Link href={takeHref} className="inline-flex items-center justify-center gap-1.5">
                    <span>Start</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </Button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function PracticeExamBrowser({
  programSlug,
  category,
  templates,
  selectedChapter,
  selectedTopic,
  onSelectChapter,
  onSelectTopic,
  emptyLabel,
  onUnlock,
}: Props) {
  // Group templates into Chapters -> Topics -> Papers
  const chapters = useMemo(() => {
    const chapterMap = new Map<
      string,
      {
        name: string;
        topics: Map<string, PracticeExamTemplate[]>;
        papers: PracticeExamTemplate[];
      }
    >();

    for (const t of templates) {
      const chName = groupLabel(
        t.chapterName,
        category === "MOCK" ? "Mock/Model Tests" : "General"
      );
      let ch = chapterMap.get(chName);
      if (!ch) {
        ch = { name: chName, topics: new Map(), papers: [] };
        chapterMap.set(chName, ch);
      }
      ch.papers.push(t);

      if (category === "TOPIC_QUIZ") {
        const tpName = groupLabel(t.topicName, t.title);
        const list = ch.topics.get(tpName) ?? [];
        list.push(t);
        ch.topics.set(tpName, list);
      }
    }

    return [...chapterMap.values()].sort((a, b) => naturalCompare(a.name, b.name));
  }, [templates, category]);

  if (templates.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
        {emptyLabel}
      </div>
    );
  }

  // 1. TOPICAL TESTS: Chapter heading -> 4-column Topic cards -> click Topic -> Papers list
  if (category === "TOPIC_QUIZ") {
    if (selectedChapter && selectedTopic) {
      const ch = chapters.find((c) => c.name === selectedChapter);
      const papers = ch?.topics.get(selectedTopic) ?? [];

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 px-2.5 text-primary hover:bg-primary/10"
                onClick={() => {
                  onSelectTopic(null);
                  onSelectChapter(null);
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                All Topics
              </Button>
              <span className="text-muted-foreground">/</span>
              <span className="font-medium text-muted-foreground">{selectedChapter}</span>
              <span className="text-muted-foreground">/</span>
              <span className="font-bold text-foreground">{selectedTopic}</span>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              {papers.length} paper{papers.length === 1 ? "" : "s"}
            </span>
          </div>

          <PaperRowList programSlug={programSlug} papers={papers} onUnlock={onUnlock} />
        </div>
      );
    }

    return (
      <div className="space-y-10">
        {chapters.map((chapter) => {
          const topicEntries = [...chapter.topics.entries()].sort((a, b) =>
            naturalCompare(a[0], b[0])
          );
          return (
            <section key={chapter.name} className="space-y-4">
              <div className="flex items-center justify-between border-b border-border/70 pb-2">
                <h3 className="text-xl font-bold tracking-tight text-foreground md:text-2xl">
                  {chapter.name}
                </h3>
                <span className="text-xs font-medium text-muted-foreground">
                  {topicEntries.length} topic{topicEntries.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {topicEntries.map(([topicName, papers]) => {
                  const totalQ = papers.reduce((sum, p) => sum + (p.totalQuestions ?? 0), 0);
                  return (
                    <button
                      key={topicName}
                      type="button"
                      onClick={() => {
                        onSelectChapter(chapter.name);
                        onSelectTopic(topicName);
                      }}
                      className="group flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 text-left shadow-sm transition hover:border-primary/40 hover:bg-primary/[0.02] hover:shadow-md"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-white">
                          <BookOpen className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <h4 className="truncate text-base font-bold text-foreground group-hover:text-primary">
                            {topicName}
                          </h4>
                          <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <FileText className="h-3.5 w-3.5" />
                              {papers.length} paper{papers.length === 1 ? "" : "s"}
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3.5 w-3.5" />
                              {totalQ} question{totalQ === 1 ? "" : "s"}
                            </span>
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  // 2. CHAPTER-WISE TESTS & 3. MOCK/MODEL TESTS:
  // Level 1: Clickable Chapter / Mock-Model bars/cards -> click -> Papers list
  const isMock = category === "MOCK";
  const backLabel = isMock ? "All Mock/Model Tests" : "All Chapters";
  const GroupIcon = isMock ? Sparkles : Layers;

  if (selectedChapter) {
    const ch = chapters.find((c) => c.name === selectedChapter);
    const papers = ch?.papers ?? [];

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-primary hover:bg-primary/10"
              onClick={() => onSelectChapter(null)}
            >
              <ArrowLeft className="h-4 w-4" />
              {backLabel}
            </Button>
            <span className="text-muted-foreground">/</span>
            <span className="font-bold text-foreground">{selectedChapter}</span>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            {papers.length} paper{papers.length === 1 ? "" : "s"}
          </span>
        </div>

        <PaperRowList programSlug={programSlug} papers={papers} onUnlock={onUnlock} />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {chapters.map((chapter) => {
        const totalQ = chapter.papers.reduce((sum, p) => sum + (p.totalQuestions ?? 0), 0);
        return (
          <button
            key={chapter.name}
            type="button"
            onClick={() => onSelectChapter(chapter.name)}
            className="group flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 text-left shadow-sm transition hover:border-primary/40 hover:bg-primary/[0.02] hover:shadow-md"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-white">
                <GroupIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-foreground group-hover:text-primary">
                  {chapter.name}
                </h3>
                <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" />
                    {chapter.papers.length} paper{chapter.papers.length === 1 ? "" : "s"}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5" />
                    {totalQ} question{totalQ === 1 ? "" : "s"}
                  </span>
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </button>
        );
      })}
    </div>
  );
}
