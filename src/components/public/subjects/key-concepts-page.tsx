"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BookOpen,
  Clock3,
  Columns,
  Download,
  ExternalLink,
  FileText,
  ImageIcon,
  Loader2,
  Lock,
  PlayCircle,
} from "lucide-react";
import { AdminModal } from "@/components/admin/shared/admin-modal";
import { GoldUnlockModal } from "@/components/public/questionbank/gold-unlock-modal";
import { PageLoader, SecureVideoPlayer } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { RichTextContent } from "@/components/ui/rich-text-content";
import { isRichTextEmpty, looksLikeHtml } from "@/lib/rich-text";
import { getInlinePdfUrl } from "@/utils/pdf-viewer";
import { ROUTES } from "@/constants";
import { useKeyConceptLesson, useKeyConceptLessons } from "@/hooks";
import { useAppSelector } from "@/store";
import { normalizeAccessBadge, tierBadgeClass, tierLabel } from "@/lib/access-tier";
import type { ApiError } from "@/types";
import type { KeyConceptLesson } from "@/types/key-concept.types";
import { cn, compareByOrderThenNaturalTitle, compareNaturalTitle } from "@/utils";
import { ResourceGridSkeleton } from "./resource-grid-skeleton";
import { ResourceHero, SubjectBreadcrumbNav, useSubjectBreadcrumbs } from "./";
import { useProgramContext } from "./use-program-context";

type Props = { programSlug: string };

const FALLBACK_THUMB = "/images/video-lessons/video-lesson-1.png";

function formatDuration(sec?: number | null) {
  if (sec == null || sec <= 0) return null;
  const m = Math.max(1, Math.round(sec / 60));
  return `${m} min`;
}

function contentLabel(type: string) {
  if (type === "VIDEO") return "Video";
  if (type === "MIXED") return "Mixed";
  if (type === "PDF") return "PDF";
  return "Article";
}

function VideoEmbed({ url, title }: { url: string; title: string }) {
  const user = useAppSelector((state) => state.auth.user);
  const watermarkText = user ? `${user.name} · ${user.phone}` : null;

  return (
    <SecureVideoPlayer
      title={title}
      directUrl={url}
      watermarkText={watermarkText}
      rounded
      className="border border-border shadow-sm"
    />
  );
}

function MarkdownBody({ text }: { text: string }) {
  const blocks = useMemo(() => {
    return text
      .trim()
      .split(/\n{2,}/)
      .map((block) => block.trim())
      .filter(Boolean);
  }, [text]);

  return (
    <div className="space-y-3 text-sm leading-relaxed text-foreground">
      {blocks.map((block, index) => {
        if (block.startsWith("### ")) {
          return (
            <h3 key={index} className="text-base font-bold">
              {block.slice(4)}
            </h3>
          );
        }
        if (block.startsWith("## ")) {
          return (
            <h2 key={index} className="text-lg font-bold">
              {block.slice(3)}
            </h2>
          );
        }
        if (block.startsWith("# ")) {
          return (
            <h1 key={index} className="text-xl font-bold">
              {block.slice(2)}
            </h1>
          );
        }
        return (
          <p key={index} className="whitespace-pre-wrap text-muted-foreground">
            {block}
          </p>
        );
      })}
    </div>
  );
}

function LessonThumb({ src, alt }: { src: string; alt: string }) {
  const [imgSrc, setImgSrc] = useState(src);
  useEffect(() => {
    setImgSrc(src);
  }, [src]);

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      className="object-cover"
      unoptimized={imgSrc.startsWith("http")}
      onError={() => {
        if (imgSrc !== FALLBACK_THUMB) setImgSrc(FALLBACK_THUMB);
      }}
    />
  );
}

function LessonVideoModal({
  open,
  onClose,
  programSlug,
  lesson,
}: {
  open: boolean;
  onClose: () => void;
  programSlug: string;
  lesson: KeyConceptLesson | null;
}) {
  const slug = lesson?.slug ?? "";
  const { data, isLoading, error } = useKeyConceptLesson(programSlug, slug);
  const detail = data?.lesson;
  const videoUrl = detail?.videoUrl || lesson?.videoUrl || null;
  const pdfUrl = detail?.pdfUrl || lesson?.pdfUrl || null;
  const noteImageUrl = detail?.noteImageUrl || lesson?.noteImageUrl || null;
  const body = detail?.bodyMarkdown || lesson?.bodyMarkdown || null;
  const inlinePdfUrl = pdfUrl ? getInlinePdfUrl(pdfUrl, { cleanEmbed: true }) : null;

  const hasVideo = Boolean(videoUrl?.trim());
  const hasPdf = Boolean(inlinePdfUrl);
  const hasText = !isRichTextEmpty(body);
  const hasImage = Boolean(noteImageUrl?.trim());
  const hasNotes = hasText || hasPdf || hasImage;
  const noteCount = Number(hasText) + Number(hasPdf) + Number(hasImage);

  const [splitRatio, setSplitRatio] = useState<"50-50" | "65-35" | "35-65" | "100-0" | "0-100">("50-50");
  const [activeNoteTab, setActiveNoteTab] = useState<"text" | "pdf" | "image">("text");

  useEffect(() => {
    setSplitRatio("50-50");
  }, [lesson?.id]);

  useEffect(() => {
    if (hasText) setActiveNoteTab("text");
    else if (hasPdf) setActiveNoteTab("pdf");
    else if (hasImage) setActiveNoteTab("image");
  }, [lesson?.id, hasText, hasPdf, hasImage]);

  const renderNoteTabs = () =>
    noteCount > 1 ? (
      <div className="inline-flex w-full rounded-xl border border-border bg-muted/40 p-1">
        {hasText ? (
          <button
            type="button"
            onClick={() => setActiveNoteTab("text")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              activeNoteTab === "text"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Text Notes</span>
          </button>
        ) : null}
        {hasPdf ? (
          <button
            type="button"
            onClick={() => setActiveNoteTab("pdf")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              activeNoteTab === "pdf"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Download className="h-3.5 w-3.5" />
            <span>PDF</span>
          </button>
        ) : null}
        {hasImage ? (
          <button
            type="button"
            onClick={() => setActiveNoteTab("image")}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              activeNoteTab === "image"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Image Note</span>
          </button>
        ) : null}
      </div>
    ) : null;

  const renderNoteBody = (tall = false) => (
    <div className="min-h-[360px] rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      {activeNoteTab === "text" && hasText && body ? (
        <div className="prose max-w-none text-foreground">
          {looksLikeHtml(body) ? (
            <RichTextContent html={body} className="text-base leading-relaxed text-foreground" />
          ) : (
            <MarkdownBody text={body} />
          )}
        </div>
      ) : null}

      {activeNoteTab === "pdf" && hasPdf && inlinePdfUrl ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Attached PDF</span>
            <Button asChild size="sm" variant="outline">
              <a href={pdfUrl!} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Open PDF in new tab
              </a>
            </Button>
          </div>
          <iframe
            key={inlinePdfUrl}
            src={inlinePdfUrl}
            title={lesson?.title ?? "Lesson PDF"}
            className={cn(
              "w-full rounded-xl border border-border bg-white",
              tall ? "h-[70vh] min-h-[500px]" : "h-[64vh] min-h-[440px]"
            )}
          />
        </div>
      ) : null}

      {activeNoteTab === "image" && hasImage && noteImageUrl ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Infographic / Diagram Note</span>
            <Button asChild size="sm" variant="outline">
              <a href={noteImageUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                View full resolution
              </a>
            </Button>
          </div>
          <div className="overflow-hidden rounded-xl border border-border bg-muted/10 p-2 text-center">
            <img
              src={noteImageUrl}
              alt={lesson?.title ?? "Lesson image note"}
              className={cn("mx-auto w-auto max-w-full rounded-lg object-contain", tall ? "max-h-[65vh]" : "max-h-[55vh]")}
            />
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <AdminModal
      open={open && Boolean(lesson)}
      title={lesson?.title ?? "Lesson"}
      description={lesson?.summary || undefined}
      onClose={onClose}
      className="sm:max-w-[94vw] xl:max-w-7xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          {slug ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={ROUTES.subjectKeyConceptLesson(programSlug, slug)}>
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Open full page
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <Button type="button" variant="outline" size="pill" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {isLoading && !detail && !hasVideo && !hasNotes ? (
        <div className="flex min-h-[12rem] flex-col items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
          Loading lesson…
        </div>
      ) : error ? (
        <p className="text-sm text-accent">
          {(error as unknown as ApiError)?.message || "Could not load this lesson."}
        </p>
      ) : hasVideo && hasNotes ? (
        <div className="space-y-4">
          {/* Layout Sizing Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/20 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Columns className="h-4 w-4 text-primary" />
              <span className="text-xs font-bold text-foreground sm:text-sm">Layout Sizing</span>
              <span className="hidden text-xs text-muted-foreground sm:inline">
                (Video & Notes Side-by-Side)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["50-50", "50:50"],
                  ["65-35", "Large Video"],
                  ["35-65", "Large Notes"],
                  ["100-0", "Video Only"],
                  ["0-100", "Notes Only"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSplitRatio(id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
                    splitRatio === id
                      ? "bg-primary text-white shadow-sm"
                      : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            className={cn(
              "grid gap-5 transition-all",
              splitRatio === "50-50" && "grid-cols-1 lg:grid-cols-2",
              splitRatio === "65-35" && "grid-cols-1 lg:grid-cols-[1.75fr_1fr]",
              splitRatio === "35-65" && "grid-cols-1 lg:grid-cols-[1fr_1.75fr]",
              (splitRatio === "100-0" || splitRatio === "0-100") && "grid-cols-1"
            )}
          >
            {splitRatio !== "0-100" ? (
              <div className="flex min-w-0 flex-col space-y-2 lg:sticky lg:top-0 lg:self-start">
                <div className="flex items-center gap-2">
                  <PlayCircle className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Video Lesson
                  </h3>
                </div>
                <VideoEmbed url={videoUrl!} title={lesson?.title ?? "Lesson video"} />
              </div>
            ) : null}

            {splitRatio !== "100-0" ? (
              <div className="flex min-w-0 flex-col space-y-2.5">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Notes (Text / PDF / Image)
                  </h3>
                </div>
                {renderNoteTabs()}
                {renderNoteBody(false)}
              </div>
            ) : null}
          </div>
        </div>
      ) : hasVideo ? (
        <VideoEmbed url={videoUrl!} title={lesson?.title ?? "Lesson video"} />
      ) : hasNotes ? (
        <div className="space-y-3">
          {renderNoteTabs()}
          {renderNoteBody(true)}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-10 text-center">
          <PlayCircle className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-sm text-muted-foreground">
            {lesson?.hasPdf
              ? "PDF is unavailable right now."
              : lesson?.hasVideo
                ? "Video is unavailable right now."
                : "No content is attached to this lesson."}
          </p>
          {lesson?.summary ? (
            <p className="mt-4 text-left text-sm text-foreground">{lesson.summary}</p>
          ) : null}
        </div>
      )}
    </AdminModal>
  );
}

export function KeyConceptsPage({ programSlug }: Props) {
  const { programName, isLoading: menuLoading } = useProgramContext(programSlug);
  const { data, isLoading, isFetching, error, refetch } = useKeyConceptLessons(programSlug);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [unlockTarget, setUnlockTarget] = useState<{
    title: string;
    requiredTier: string;
  }>({ title: "", requiredTier: "GOLD" });
  const [activeLesson, setActiveLesson] = useState<KeyConceptLesson | null>(null);

  const lessons = useMemo(
    () => [...(data?.lessons ?? [])].sort(compareByOrderThenNaturalTitle),
    [data?.lessons]
  );

  const sections = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        chapterTitle: string;
        topicTitle: string;
        topicNumber: number;
        lessons: KeyConceptLesson[];
      }
    >();
    for (const lesson of lessons) {
      const topic = lesson.topic;
      const key = topic?.id ?? "other";
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          chapterTitle: topic ? `${topic.number}. ${topic.title}` : "Lessons",
          topicTitle: topic?.title ?? "Key Concepts",
          topicNumber: topic?.number ?? 9999,
          lessons: [],
        });
      }
      map.get(key)!.lessons.push(lesson);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.topicNumber !== b.topicNumber) return a.topicNumber - b.topicNumber;
      return compareNaturalTitle(a.topicTitle, b.topicTitle);
    });
  }, [lessons]);

  const breadcrumbs = useSubjectBreadcrumbs({
    programSlug,
    resourceSlug: "key-concepts",
    resourceLabel: "Key Concepts",
    resourceHref: ROUTES.subjectResource(programSlug, "key-concepts"),
  });

  const openUnlock = (lesson: KeyConceptLesson) => {
    setUnlockTarget({
      title: lesson.title,
      requiredTier: String(lesson.accessTier ?? "GOLD"),
    });
    setUnlockOpen(true);
  };

  if (menuLoading && isLoading) {
    return <PageLoader label="Loading key concepts..." />;
  }

  return (
    <div className="bg-background pb-16">
      <ResourceHero
        programSlug={programSlug}
        title={`${programName} Key Concepts`}
        description="Short lessons for each chapter — read or watch, then practice in the Questionbank."
        icon={<PlayCircle className="h-7 w-7 text-primary" aria-hidden />}
        breadcrumbs={<SubjectBreadcrumbNav items={breadcrumbs} />}
      />

      <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 md:px-6 md:py-14">
        {isFetching ? (
          <p className="text-sm text-muted-foreground" role="status">
            Refreshing lessons…
          </p>
        ) : null}

        {error ? (
          <p className="text-sm text-accent">
            {(error as unknown as ApiError)?.message || "Failed to load lessons"}
          </p>
        ) : null}

        {isLoading ? (
          <ResourceGridSkeleton count={4} columns="4" />
        ) : sections.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No key concept lessons published yet for this program.
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link href={ROUTES.subjectQuestionbank(programSlug)}>Open Questionbank</Link>
            </Button>
          </div>
        ) : (
          sections.map((section) => (
            <section key={section.id}>
              <h2 className="text-lg font-bold text-foreground sm:text-xl md:text-2xl">
                {section.chapterTitle}
              </h2>
              <p className="mt-1 text-sm font-semibold text-primary">{section.topicTitle}</p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {section.lessons.map((lesson) => {
                  const locked = Boolean(lesson.locked);
                  const badge = normalizeAccessBadge(lesson.accessTier);
                  const duration = formatDuration(lesson.durationSec);
                  const thumb = lesson.thumbnailUrl || FALLBACK_THUMB;

                  return (
                    <article
                      key={lesson.id}
                      className={cn(
                        "flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_24px_-16px_rgba(24,119,242,0.16)] transition",
                        !locked &&
                          "hover:border-primary/30 hover:shadow-[0_12px_30px_-14px_rgba(24,119,242,0.24)]"
                      )}
                    >
                      <div className="relative h-28 w-full bg-primary-muted sm:h-32">
                        <LessonThumb src={thumb} alt={lesson.title} />
                        {locked ? (
                          <div className="absolute inset-0 flex items-center justify-center bg-[#0f172a]/45">
                            <Lock className="h-6 w-6 text-white" aria-hidden />
                          </div>
                        ) : null}
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                            {contentLabel(lesson.contentType)}
                          </span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase text-white",
                              tierBadgeClass(badge)
                            )}
                          >
                            {badge !== "FREE" ? <Lock className="h-3 w-3" aria-hidden /> : null}
                            {tierLabel(badge)}
                          </span>
                        </div>
                        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold text-foreground">
                          {lesson.title}
                        </h3>
                        {lesson.summary ? (
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                            {lesson.summary}
                          </p>
                        ) : null}
                        {duration ? (
                          <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock3 className="h-3.5 w-3.5" aria-hidden />
                            {duration}
                          </p>
                        ) : (
                          <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <BookOpen className="h-3.5 w-3.5" aria-hidden />
                            Lesson
                          </p>
                        )}
                        <div className="mt-auto pt-4">
                          {locked ? (
                            <Button
                              type="button"
                              size="pill"
                              variant="outline"
                              className="w-full border-[#d4a017]/50 text-[#9a3412]"
                              onClick={() => openUnlock(lesson)}
                            >
                              <Lock className="h-3.5 w-3.5" aria-hidden />
                              Unlock {tierLabel(badge)}
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="pill"
                              variant="outline"
                              className="w-full"
                              onClick={() => setActiveLesson(lesson)}
                            >
                              <PlayCircle className="h-3.5 w-3.5" aria-hidden />
                              Open lesson
                            </Button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      <LessonVideoModal
        open={Boolean(activeLesson)}
        onClose={() => setActiveLesson(null)}
        programSlug={programSlug}
        lesson={activeLesson}
      />

      {data?.program ? (
        <GoldUnlockModal
          open={unlockOpen}
          onClose={() => setUnlockOpen(false)}
          programId={data.program.id}
          programName={data.program.name}
          programSlug={programSlug}
          subtopicTitle={unlockTarget.title}
          requiredTier={unlockTarget.requiredTier}
          onUnlocked={() => {
            void refetch();
          }}
          returnPath={`${ROUTES.subjectResource(programSlug, "key-concepts")}?unlocked=1`}
        />
      ) : null}
    </div>
  );
}
