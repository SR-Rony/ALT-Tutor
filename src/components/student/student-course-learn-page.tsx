"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Clock,
  FileText,
  HelpCircle,
  Layers,
  ListChecks,
  Lock,
  Sparkles,
  Timer,
} from "lucide-react";
import { PracticeExamBrowser } from "@/components/public/subjects/practice-exam-browser";
import {
  PRACTICE_EXAM_CATEGORIES,
  type PracticeExamMode,
  type PracticeExamTemplate,
  type PracticeExamType,
} from "@/types/practice-exam.types";
import { PageLoader } from "@/components/shared";
import { SecureVideoPlayer } from "@/components/shared/secure-video-player";
import { Button } from "@/components/ui/button";
import { RichTextContent } from "@/components/ui/rich-text-content";
import { ROUTES, queryKeys } from "@/constants";
import {
  useCourseDetail,
  useCourseLearnQuestionbank,
  useKeyConceptLessons,
  usePastPaperArchive,
  usePracticeExamTemplates,
  useQbProgram,
  useStudentCourses,
} from "@/hooks";
import { formatLessonDuration } from "@/lib/course-format";
import { formatAccessRemaining, formatShortDate } from "@/lib/format";
import { apiClient } from "@/services/api-client";
import { keyConceptsService } from "@/services/key-concepts.service";
import { pastPapersService } from "@/services/past-papers.service";
import { practiceExamsService } from "@/services/practice-exams.service";
import { useAppSelector } from "@/store";
import type { CourseDetail, CourseLesson } from "@/types/course.types";
import { cn } from "@/utils";
import { isPlayableVideoLesson, resolveLessonPdfUrl } from "@/utils/pdf-viewer";

type Props = { slug: string };
type CourseTab =
  | "key-concepts"
  | "questionbank"
  | "past-papers"
  | "practice-exams";

const TABS: { id: CourseTab; label: string; icon: typeof BookOpen }[] = [
  { id: "key-concepts", label: "Key Concepts", icon: BookOpen },
  { id: "questionbank", label: "Question Bank", icon: HelpCircle },
  { id: "past-papers", label: "Past Papers", icon: FileText },
  { id: "practice-exams", label: "Practice Exams", icon: ClipboardList },
];

type ProgramLink = NonNullable<CourseDetail["programLinks"]>[number];

const RESOURCE_GRID =
  "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";

function ResourceCard({
  href,
  title,
  meta,
  locked,
  unlockHref,
  icon: Icon = BookOpen,
}: {
  href: string;
  title: string;
  meta: string;
  actionLabel?: string;
  locked?: boolean;
  unlockHref?: string;
  icon?: typeof BookOpen;
}) {
  const target = locked ? unlockHref ?? href : href;
  return (
    <Link
      href={target}
      className={cn(
        "group flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 text-left shadow-sm transition hover:border-primary/40 hover:bg-primary/[0.02] hover:shadow-md",
        locked && "hover:border-[#d4a017]/60 hover:bg-[#fffbeb]/40"
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition",
            locked
              ? "bg-[#fef3c7] text-[#92400e] group-hover:bg-[#d4a017] group-hover:text-white"
              : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white"
          )}
        >
          {locked ? <Lock className="h-5 w-5" aria-hidden /> : <Icon className="h-5 w-5" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-bold text-foreground group-hover:text-primary">
            {title}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{meta}</p>
        </div>
      </div>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
        aria-hidden
      />
    </Link>
  );
}

function LessonPlayer({ lesson }: { lesson: CourseLesson }) {
  const user = useAppSelector((state) => state.auth.user);
  const watermarkText = user ? `${user.name} · ${user.phone}` : null;
  const pdfUrl = resolveLessonPdfUrl(lesson);
  const type = String(lesson.type).toUpperCase();

  if (pdfUrl) {
    return (
      <iframe
        key={pdfUrl}
        src={pdfUrl}
        title={lesson.title}
        className="h-[70vh] w-full rounded-xl border border-border bg-white"
      />
    );
  }

  if (type === "VIDEO" || isPlayableVideoLesson(lesson)) {
    return (
      <SecureVideoPlayer
        lessonId={lesson.id}
        title={lesson.title}
        watermarkText={watermarkText}
        rounded
      />
    );
  }

  if (type === "TEXT" && lesson.body) {
    return (
      <div className="min-h-[240px] rounded-xl border border-border bg-card p-6">
        <RichTextContent html={lesson.body} className="text-sm leading-relaxed text-foreground" />
      </div>
    );
  }

  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-xl bg-muted">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        {type === "VIDEO" ? (
          <BookOpen className="h-7 w-7" aria-hidden />
        ) : (
          <FileText className="h-7 w-7" aria-hidden />
        )}
      </span>
      <p className="text-sm font-medium text-foreground">{lesson.title}</p>
      <p className="text-xs text-muted-foreground">No content uploaded for this lesson yet.</p>
    </div>
  );
}

function CourseHero({
  course,
  progress,
  isCompleted,
  lessonCount,
  totalSeconds,
  programCount,
  accessLabel,
  accessUrgent,
  enrolledAt,
}: {
  course: CourseDetail;
  progress: number;
  isCompleted: boolean;
  lessonCount: number;
  totalSeconds: number;
  programCount: number;
  accessLabel: string;
  accessUrgent?: boolean;
  enrolledAt?: string | null;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_12px_40px_-20px_rgba(24,119,242,0.25)]">
      <div className="relative min-h-[140px] bg-gradient-to-br from-primary/15 via-card to-accent/10 p-6 sm:p-8">
        {course.thumbnail ? (
          <>
            <Image
              src={course.thumbnail}
              alt=""
              fill
              className="object-cover opacity-20"
              sizes="(max-width: 1280px) 100vw, 1200px"
              aria-hidden
            />
            <div className="absolute inset-0 bg-gradient-to-r from-card via-card/95 to-card/80" />
          </>
        ) : null}
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {course.category?.name ?? "Course"}
              {course.level ? ` · ${String(course.level).replace(/_/g, " ")}` : ""}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {course.title}
            </h1>
            {course.teacher?.name ? (
              <p className="mt-1 text-sm text-muted-foreground">Instructor · {course.teacher.name}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-full bg-background/80 px-2.5 py-1">
                <HelpCircle className="h-3.5 w-3.5 text-primary" aria-hidden />
                {programCount} subject{programCount === 1 ? "" : "s"}
              </span>
              {totalSeconds > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-background/80 px-2.5 py-1">
                  <Layers className="h-3.5 w-3.5 text-primary" aria-hidden />
                  {formatLessonDuration(totalSeconds)}
                </span>
              ) : null}
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold",
                  accessUrgent
                    ? "bg-amber-100 text-amber-800"
                    : "bg-background/80 text-muted-foreground"
                )}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden />
                {accessLabel}
              </span>
              {enrolledAt ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-background/80 px-2.5 py-1">
                  <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden />
                  Enrolled {formatShortDate(enrolledAt)}
                </span>
              ) : null}
            </div>
          </div>
          <div className="w-full shrink-0 rounded-xl border border-border/80 bg-background/90 p-4 sm:w-56">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-foreground">Progress</span>
              <span className="font-bold text-accent-green">{progress}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-accent-green transition-all"
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              />
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Award className="h-3.5 w-3.5" aria-hidden />
              {course.hasCertificate === false
                ? "No certificate"
                : isCompleted
                  ? "Certificate earned"
                  : "Certificate pending"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function LinkedProgramsEmpty({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-14 text-center">
      <Sparkles className="mx-auto h-10 w-10 text-muted-foreground/50" aria-hidden />
      <h2 className="mt-4 text-lg font-bold text-foreground">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      <Button asChild size="sm" variant="outline" className="mt-5">
        <Link href={ROUTES.student.payments}>My Gold access</Link>
      </Button>
    </div>
  );
}

function CourseAssignedEmptyFallback({
  kind,
  programLinks,
  courseId,
  icon: Icon,
  title,
  description,
}: {
  kind: "key-concepts" | "practice-exams" | "past-papers";
  programLinks: ProgramLink[];
  courseId: string;
  icon: typeof BookOpen;
  title: string;
  description: string;
}) {
  const userId = useAppSelector((s) => s.auth.user?.id);
  const authKey = userId ?? "anon";

  const results = useQueries({
    queries: programLinks.map((link) => {
      const slug = link.program.slug;
      if (kind === "key-concepts") {
        return {
          queryKey: queryKeys.keyConcepts.program(slug, authKey, courseId),
          queryFn: () => keyConceptsService.listLessons(slug, courseId),
          enabled: Boolean(slug && courseId),
        };
      }
      if (kind === "practice-exams") {
        return {
          queryKey: queryKeys.practiceExams.program(slug, authKey, courseId),
          queryFn: () => practiceExamsService.listTemplates(slug, courseId),
          enabled: Boolean(slug && courseId),
        };
      }
      return {
        queryKey: queryKeys.pastPapers.program(slug, authKey, courseId),
        queryFn: () => pastPapersService.listArchive(slug, courseId),
        enabled: Boolean(slug && courseId),
      };
    }),
  });

  const loading = results.some((r) => r.isLoading || r.isPending);
  if (loading) return null;

  const total = results.reduce((sum, r) => {
    const data = r.data as
      | { lessons?: unknown[]; templates?: unknown[]; papers?: unknown[] }
      | undefined;
    if (!data) return sum;
    if (kind === "key-concepts") return sum + (data.lessons?.length ?? 0);
    if (kind === "practice-exams") return sum + (data.templates?.length ?? 0);
    return sum + (data.papers?.length ?? 0);
  }, 0);

  if (total > 0) return null;

  return (
    <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-10 text-center">
      <Icon className="mx-auto h-8 w-8 text-muted-foreground/60" aria-hidden />
      <p className="mt-3 font-semibold text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function ProgramMainQuestionbankSection({ programSlug }: { programSlug: string }) {
  const { data, isLoading } = useQbProgram(programSlug);
  if (isLoading || !data?.qbTopics?.length) return null;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-foreground">{data.name}</h3>
        <p className="text-sm text-muted-foreground">
          {data.qbTopics.length} topic{data.qbTopics.length === 1 ? "" : "s"}
        </p>
      </div>
      <div className="space-y-8">
        {data.qbTopics.map((topic) => (
          <section key={topic.id}>
            <p className="text-sm font-medium text-muted-foreground">Topic {topic.number}</p>
            <h4 className="mt-1 text-xl font-bold text-foreground md:text-2xl">{topic.title}</h4>
            <div className={cn(RESOURCE_GRID, "mt-4")}>
              {topic.subtopics.map((sub, subIndex) => {
                const serial = `${topic.number}.${subIndex + 1}`;
                const qCount = sub._count?.questions ?? 0;
                return (
                  <ResourceCard
                    key={sub.id}
                    href={ROUTES.subjectQuestionbankStudy(programSlug, sub.slug)}
                    title={`${serial} ${sub.title}`}
                    meta={`${qCount} question${qCount === 1 ? "" : "s"}`}
                    icon={HelpCircle}
                  />
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function CourseQuestionbankPanel({
  courseId,
  programLinks,
  canAccessResources,
}: {
  courseId: string;
  programLinks: ProgramLink[];
  canAccessResources: boolean;
}) {
  const { data, isLoading, error } = useCourseLearnQuestionbank(
    courseId,
    canAccessResources
  );

  if (!canAccessResources) {
    return (
      <LinkedProgramsEmpty
        title="Enrollment required"
        description="Enroll in this course to access its Questionbank study sets."
      />
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center text-sm text-muted-foreground">
        Loading course questionbank…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
        <p className="text-sm text-muted-foreground">
          {(error as { message?: string })?.message ||
            "Could not load this course questionbank."}
        </p>
      </div>
    );
  }

  const programs = data?.programs ?? [];

  if (programs.length === 0 && programLinks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
        <HelpCircle className="mx-auto h-10 w-10 text-muted-foreground/50" aria-hidden />
        <h2 className="mt-4 text-lg font-bold text-foreground">No questionbank for this course</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Link a subject or assign questions in the course workspace.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Question Bank</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Study sets from linked subjects and this course.
        </p>
      </div>
      {programs.length > 0 ? (
        programs.map((program) => {
        const totalSets = program.topics.reduce((sum, t) => sum + t.subtopics.length, 0);
        return (
          <div key={program.id} className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-foreground">
                {program.subject?.name ?? program.name}
              </h3>
              <p className="text-sm text-muted-foreground">
                {program.topics.length} themes · {totalSets} study sets
              </p>
            </div>
            <div className="space-y-10">
              {program.topics.map((topic) => (
                <section key={topic.id}>
                  <p className="text-sm font-medium text-muted-foreground">Topic {topic.number}</p>
                  <h4 className="mt-1 text-2xl font-bold text-foreground md:text-[1.75rem]">
                    {topic.title}
                  </h4>
                  {topic.description ? (
                    <RichTextContent
                      html={topic.description}
                      className="mt-2 max-w-3xl text-sm text-muted-foreground"
                    />
                  ) : null}
                  <div className={cn(RESOURCE_GRID, "mt-6")}>
                    {topic.subtopics.map((sub, subIndex) => {
                      const serial = `${topic.number}.${subIndex + 1}`;
                      return (
                        <ResourceCard
                          key={sub.id}
                          href={ROUTES.subjectQuestionbankStudy(program.slug, sub.slug)}
                          title={`${serial} ${sub.title}`}
                          meta={
                            sub.questionCount > 0
                              ? `${sub.questionCount} course question${sub.questionCount === 1 ? "" : "s"} in this study set.`
                              : "Practice questions in this study set."
                          }
                          actionLabel="Open Study"
                        />
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        );
      })
      ) : (
        programLinks.map((link) => (
          <ProgramMainQuestionbankSection
            key={link.program.id}
            programSlug={link.program.slug}
          />
        ))
      )}
    </div>
  );
}

function ProgramKeyConceptsSection({
  programSlug,
  programName,
  courseId,
}: {
  programSlug: string;
  programName: string;
  courseId?: string;
}) {
  const { data: courseData, isLoading: cLoading, error: cError } = useKeyConceptLessons(programSlug, courseId);
  const { data: mainData, isLoading: mLoading } = useKeyConceptLessons(programSlug);
  const isLoading = cLoading || mLoading;
  const error = cError;

  const lessons = useMemo(() => {
    const map = new Map<string, NonNullable<typeof mainData>["lessons"][number]>();
    for (const l of mainData?.lessons ?? []) map.set(l.id, l);
    for (const l of courseData?.lessons ?? []) map.set(l.id, l);
    return [...map.values()];
  }, [mainData?.lessons, courseData?.lessons]);

  if (isLoading) {
    return (
      <div className="rounded-xl border border-border bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
        Loading {programName} key concepts…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
        <p className="text-sm text-muted-foreground">Could not load key concepts for {programName}.</p>
        <Button asChild size="sm" variant="outline" className="mt-3">
          <Link href={ROUTES.subjectResource(programSlug, "key-concepts")}>Open Key Concepts</Link>
        </Button>
      </div>
    );
  }

  if (lessons.length === 0) {
    // Course-scoped lists hide empty programs; panel shows one empty state.
    if (courseId) return null;
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-10 text-center">
        <BookOpen className="mx-auto h-8 w-8 text-muted-foreground/60" aria-hidden />
        <p className="mt-3 font-semibold text-foreground">No key concepts yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Nothing published under <span className="font-medium text-foreground">{programName}</span>{" "}
          Key Concepts yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-foreground">{programName}</h3>
        <p className="text-sm text-muted-foreground">{lessons.length} lessons</p>
      </div>
      <div className={RESOURCE_GRID}>
        {lessons.map((lesson) => {
          const locked = Boolean(lesson.locked);
          return (
            <ResourceCard
              key={lesson.id}
              href={ROUTES.subjectKeyConceptLesson(programSlug, lesson.slug)}
              unlockHref={ROUTES.subjectResource(programSlug, "key-concepts")}
              title={lesson.title}
              meta={[
                lesson.topic ? `Theme ${lesson.topic.number}` : null,
                lesson.contentType === "VIDEO"
                  ? "Video lesson"
                  : lesson.contentType === "MIXED"
                    ? "Mixed lesson"
                    : lesson.contentType === "PDF"
                      ? "PDF lesson"
                      : "Article lesson",
              ]
                .filter(Boolean)
                .join(" · ")}
              actionLabel="Open Study"
              locked={locked}
            />
          );
        })}
      </div>
    </div>
  );
}

function CourseKeyConceptsPanel({
  programLinks,
  courseId,
}: {
  programLinks: ProgramLink[];
  courseId: string;
}) {
  if (programLinks.length === 0) {
    return (
      <LinkedProgramsEmpty
        title="Key Concepts not set"
        description="Your admin can add Key Concepts for this course in the course workspace."
      />
    );
  }

  return (
    <div className="space-y-8 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Key Concepts</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Lessons assigned to this course only.
        </p>
      </div>
      {programLinks.map((link) => (
        <ProgramKeyConceptsSection
          key={link.program.id}
          programSlug={link.program.slug}
          programName={link.program.name}
          courseId={courseId}
        />
      ))}
      <CourseAssignedEmptyFallback
        kind="key-concepts"
        programLinks={programLinks}
        courseId={courseId}
        icon={BookOpen}
        title="No key concepts for this course"
        description="Nothing has been assigned under Key Concepts for this course yet."
      />
    </div>
  );
}

function ProgramPracticeExamsSection({
  programSlug,
  programName,
  courseId,
}: {
  programSlug: string;
  programName: string;
  courseId?: string;
}) {
  const { data: courseData, isLoading: cLoading, error: cError } = usePracticeExamTemplates(programSlug, courseId);
  const { data: mainData, isLoading: mLoading } = usePracticeExamTemplates(programSlug);
  const isLoading = cLoading || mLoading;
  const error = cError;

  const [categoryFilter, setCategoryFilter] = useState<PracticeExamType>("TOPIC_QUIZ");
  const [formatFilter, setFormatFilter] = useState<PracticeExamMode | "ANY">("ANY");
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);

  const templates = useMemo(() => {
    const map = new Map<string, PracticeExamTemplate>();
    for (const t of mainData?.templates ?? []) map.set(t.id, t);
    for (const t of courseData?.templates ?? []) map.set(t.id, t);
    return [...map.values()];
  }, [mainData?.templates, courseData?.templates]);

  const categoryCounts = useMemo(() => {
    const counts: Record<PracticeExamType, number> = { TOPIC_QUIZ: 0, LADDER: 0, MOCK: 0 };
    for (const t of templates) {
      const type = t.type || "TOPIC_QUIZ";
      if (counts[type] !== undefined) counts[type] += 1;
      else counts.TOPIC_QUIZ += 1;
    }
    return counts;
  }, [templates]);

  const filtered = useMemo(() => {
    return templates.filter((t) => {
      const type = t.type || "TOPIC_QUIZ";
      if (type !== categoryFilter) return false;
      if (formatFilter !== "ANY" && (t.mode ?? "MCQ") !== formatFilter) return false;
      return true;
    });
  }, [templates, categoryFilter, formatFilter]);

  if (isLoading) {
    return (
      <div className="rounded-xl border border-border bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
        Loading {programName} practice exams…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
        <p className="text-sm text-muted-foreground">Could not load practice exams for {programName}.</p>
        <Button asChild size="sm" variant="outline" className="mt-3">
          <Link href={ROUTES.subjectResource(programSlug, "practice-exams")}>Open Practice Exams</Link>
        </Button>
      </div>
    );
  }

  if (templates.length === 0) {
    if (courseId) return null;
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-10 text-center">
        <Timer className="mx-auto h-8 w-8 text-muted-foreground/60" aria-hidden />
        <p className="mt-3 font-semibold text-foreground">No practice exams yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Nothing published under <span className="font-medium text-foreground">{programName}</span>{" "}
          Practice Exams yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-foreground">{programName}</h3>
        <p className="text-sm text-muted-foreground">{templates.length} exams</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {PRACTICE_EXAM_CATEGORIES.map((cat) => {
          const isSelected = categoryFilter === cat.id;
          const count = categoryCounts[cat.id] ?? 0;
          const Icon = cat.id === "TOPIC_QUIZ" ? BookOpen : cat.id === "LADDER" ? Layers : Sparkles;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategoryFilter(cat.id);
                setSelectedChapter(null);
                setSelectedTopic(null);
              }}
              className={cn(
                "group flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition-all",
                isSelected
                  ? "border-primary bg-primary/5 shadow-sm ring-2 ring-primary"
                  : "border-border bg-card hover:border-primary/40 hover:shadow-sm"
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-xl transition",
                      isSelected ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-bold text-foreground">{cat.label}</span>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-bold",
                    isSelected ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                  )}
                >
                  {count}
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{cat.description}</p>
            </button>
          );
        })}
      </div>

      <div className="inline-flex flex-wrap rounded-2xl border border-border bg-muted/40 p-1">
        {(
          [
            { id: "ANY", label: "All", icon: Timer },
            { id: "MCQ", label: "MCQ", icon: ListChecks },
            { id: "WRITTEN", label: "Written", icon: FileText },
          ] as const
        ).map((option) => {
          const Icon = option.icon;
          const active = formatFilter === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setFormatFilter(option.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {option.label}
            </button>
          );
        })}
      </div>

      <PracticeExamBrowser
        programSlug={programSlug}
        category={categoryFilter}
        templates={filtered}
        selectedChapter={selectedChapter}
        selectedTopic={selectedTopic}
        onSelectChapter={setSelectedChapter}
        onSelectTopic={setSelectedTopic}
        emptyLabel="No exams in this category."
        onUnlock={() => {}}
      />
    </div>
  );
}

function CoursePracticeExamsPanel({
  programLinks,
  courseId,
}: {
  programLinks: ProgramLink[];
  courseId: string;
}) {
  if (programLinks.length === 0) {
    return (
      <LinkedProgramsEmpty
        title="Practice Exams not set"
        description="Your admin can add Practice Exams for this course in the course workspace."
      />
    );
  }

  return (
    <div className="space-y-8 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Practice Exams</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Exams assigned to this course only.
        </p>
      </div>
      {programLinks.map((link) => (
        <ProgramPracticeExamsSection
          key={link.program.id}
          programSlug={link.program.slug}
          programName={link.program.name}
          courseId={courseId}
        />
      ))}
      <CourseAssignedEmptyFallback
        kind="practice-exams"
        programLinks={programLinks}
        courseId={courseId}
        icon={Timer}
        title="No practice exams for this course"
        description="Nothing has been assigned under Practice Exams for this course yet."
      />
    </div>
  );
}

function ProgramPastPapersSection({
  programSlug,
  programName,
  courseId,
}: {
  programSlug: string;
  programName: string;
  courseId?: string;
}) {
  const { data: courseData, isLoading: cLoading, error: cError } = usePastPaperArchive(programSlug, courseId);
  const { data: mainData, isLoading: mLoading } = usePastPaperArchive(programSlug);
  const isLoading = cLoading || mLoading;
  const error = cError;

  const papers = useMemo(() => {
    const cList = courseData?.papers ?? courseData?.years?.flatMap((y) => y.papers) ?? [];
    const mList = mainData?.papers ?? mainData?.years?.flatMap((y) => y.papers) ?? [];
    const map = new Map<string, (typeof mList)[number]>();
    for (const p of mList) map.set(p.id, p);
    for (const p of cList) map.set(p.id, p);
    return [...map.values()];
  }, [courseData, mainData]);

  if (isLoading) {
    return (
      <div className="rounded-xl border border-border bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
        Loading {programName} past papers…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
        <p className="text-sm text-muted-foreground">Could not load past papers for {programName}.</p>
        <Button asChild size="sm" variant="outline" className="mt-3">
          <Link href={ROUTES.subjectResource(programSlug, "past-papers")}>Open Past Papers</Link>
        </Button>
      </div>
    );
  }

  if (papers.length === 0) {
    if (courseId) return null;
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-10 text-center">
        <FileText className="mx-auto h-8 w-8 text-muted-foreground/60" aria-hidden />
        <p className="mt-3 font-semibold text-foreground">No past papers yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Nothing published under <span className="font-medium text-foreground">{programName}</span>{" "}
          Past Papers yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-foreground">{programName}</h3>
        <p className="text-sm text-muted-foreground">{papers.length} papers</p>
      </div>
      <div className={RESOURCE_GRID}>
        {papers.map((paper) => {
          const locked = Boolean(paper.locked);
          return (
            <ResourceCard
              key={paper.id}
              href={ROUTES.subjectPastPaper(programSlug, paper.slug)}
              unlockHref={ROUTES.subjectResource(programSlug, "past-papers")}
              title={paper.title}
              meta={[
                String(paper.year),
                paper.session || null,
                paper.paperCode || null,
                paper.totalQuestions ? `${paper.totalQuestions} questions` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              actionLabel="Open Study"
              locked={locked}
            />
          );
        })}
      </div>
    </div>
  );
}

function CoursePastPapersPanel({
  programLinks,
  courseId,
}: {
  programLinks: ProgramLink[];
  courseId: string;
}) {
  if (programLinks.length === 0) {
    return (
      <LinkedProgramsEmpty
        title="Past Papers not set"
        description="Your admin can add Past Papers for this course in the course workspace."
      />
    );
  }

  return (
    <div className="space-y-8 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Past Papers</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Papers assigned to this course only.
        </p>
      </div>
      {programLinks.map((link) => (
        <ProgramPastPapersSection
          key={link.program.id}
          programSlug={link.program.slug}
          programName={link.program.name}
          courseId={courseId}
        />
      ))}
      <CourseAssignedEmptyFallback
        kind="past-papers"
        programLinks={programLinks}
        courseId={courseId}
        icon={FileText}
        title="No past papers for this course"
        description="Nothing has been assigned under Past Papers for this course yet."
      />
    </div>
  );
}

export function StudentCourseLearnPage({ slug }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedLessonId = searchParams.get("lesson");
  const tabParam = searchParams.get("tab");
  const activeTab: CourseTab =
    tabParam === "questionbank" ||
    tabParam === "key-concepts" ||
    tabParam === "practice-exams" ||
    tabParam === "past-papers"
      ? tabParam
      : "key-concepts";

  const { data: course, isLoading } = useCourseDetail(slug);
  const { data: enrollments = [], isLoading: enrollmentsLoading } = useStudentCourses();

  const [lessonIndex, setLessonIndex] = useState(0);
  const [contentLessons, setContentLessons] = useState<CourseLesson[] | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);

  const enrollment = useMemo(
    () =>
      enrollments.find(
        (item) =>
          item.course.slug === slug && String(item.status).toUpperCase() !== "CANCELLED"
      ) ?? null,
    [enrollments, slug]
  );
  const isFree = Number(course?.price ?? 0) <= 0;
  const isEnrolled = Boolean(enrollment);
  const canAccessResources = isEnrolled || isFree;
  const hasPreviewLessons = useMemo(
    () =>
      course?.chapters.some((chapter) => chapter.lessons.some((lesson) => lesson.isPreview)) ??
      false,
    [course]
  );
  const previewOnlyAccess = !isEnrolled && !isFree && hasPreviewLessons;
  const canAccess = isEnrolled || isFree || previewOnlyAccess;

  const canOpenLesson = useCallback(
    (lesson: CourseLesson) => isEnrolled || isFree || Boolean(lesson.isPreview),
    [isEnrolled, isFree]
  );

  const setTab = useCallback(
    (tab: CourseTab) => {
      const params = new URLSearchParams(searchParams.toString());
      if (tab === "key-concepts") params.delete("tab");
      else params.set("tab", tab);
      const q = params.toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  useEffect(() => {
    if (!course || !canAccess) {
      setContentLessons(null);
      return;
    }

    if (isFree || previewOnlyAccess) {
      setContentError(null);
      setContentLessons(
        course.chapters.flatMap((chapter) =>
          chapter.lessons.map((lesson) => ({
            ...lesson,
            attachments: lesson.attachments ?? [],
          }))
        )
      );
      return;
    }

    let cancelled = false;
    const load = async () => {
      setContentError(null);
      try {
        const chapterLessons = await Promise.all(
          course.chapters.map(async (chapter) => {
            const response = await apiClient.get<CourseLesson[]>(
              `/lessons?chapterId=${encodeURIComponent(chapter.id)}`
            );
            return (response.data ?? []).map((lesson) => ({
              ...lesson,
              attachments: lesson.attachments ?? [],
            }));
          })
        );
        if (!cancelled) {
          setContentLessons(chapterLessons.flat().sort((a, b) => a.order - b.order));
        }
      } catch {
        if (!cancelled) {
          setContentError("Could not load lesson content. Please try again.");
          setContentLessons([]);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [canAccess, course, isFree, previewOnlyAccess]);

  const lessons = useMemo(() => {
    if (!course) return [];
    const byId = new Map((contentLessons ?? []).map((lesson) => [lesson.id, lesson]));
    return course.chapters.flatMap((chapter) =>
      chapter.lessons.map((lesson) => ({
        lesson: byId.get(lesson.id) ?? lesson,
        chapterTitle: chapter.title,
      }))
    );
  }, [course, contentLessons]);

  const programLinks = course?.programLinks ?? [];

  useEffect(() => {
    if (!requestedLessonId || lessons.length === 0) return;
    const requestedIndex = lessons.findIndex(({ lesson }) => lesson.id === requestedLessonId);
    if (requestedIndex >= 0 && canOpenLesson(lessons[requestedIndex]!.lesson)) {
      setLessonIndex(requestedIndex);
    }
  }, [lessons, requestedLessonId, canOpenLesson]);

  if ((isLoading || enrollmentsLoading) && !course) {
    return <PageLoader label="Loading course..." />;
  }

  if (!course) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
        <p className="text-sm text-muted-foreground">Course not found.</p>
        <Button asChild size="sm" className="mt-4">
          <Link href={ROUTES.student.courses}>Back to My Courses</Link>
        </Button>
      </div>
    );
  }

  if (!canAccess) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
        <span className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Lock className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="text-xl font-bold text-foreground">Enrollment required</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This is a paid course. Enroll to access lessons and linked subject practice.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild size="sm">
            <Link href={ROUTES.courseDetail(slug)}>View course details</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={ROUTES.student.courses}>Back to My Courses</Link>
          </Button>
        </div>
      </div>
    );
  }

  const currentEntry = lessons[lessonIndex] ?? null;
  const current = currentEntry
    ? {
        ...currentEntry,
        lessonAccessible: canOpenLesson(currentEntry.lesson),
      }
    : null;
  const totalSeconds = lessons.reduce(
    (sum, { lesson }) => sum + (Number(lesson.duration) || 0),
    0
  );
  const progress = enrollment?.progress ?? 0;
  const isCompleted = String(enrollment?.status ?? "").toUpperCase() === "COMPLETED";
  const accessInfo = formatAccessRemaining(enrollment?.expiresAt);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5 text-muted-foreground">
        <Link href={ROUTES.student.courses}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          My Courses
        </Link>
      </Button>

      <CourseHero
        course={course}
        progress={progress}
        isCompleted={isCompleted}
        lessonCount={lessons.length}
        totalSeconds={totalSeconds}
        programCount={programLinks.length}
        accessLabel={accessInfo.label}
        accessUrgent={Boolean(accessInfo.expired || (accessInfo.daysLeft != null && accessInfo.daysLeft <= 7))}
        enrolledAt={enrollment?.enrolledAt}
      />

      <nav
        className="flex flex-wrap gap-1 rounded-xl border border-border bg-muted/40 p-1"
        aria-label="Course sections"
      >
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition sm:flex-none",
              activeTab === id
                ? "bg-card text-primary shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </button>
        ))}
      </nav>

      {activeTab === "questionbank" ? (
        <CourseQuestionbankPanel
          courseId={course.id}
          programLinks={programLinks}
          canAccessResources={canAccessResources}
        />
      ) : null}

      {activeTab === "key-concepts" ? (
        canAccessResources ? (
          <CourseKeyConceptsPanel programLinks={programLinks} courseId={course.id} />
        ) : (
          <LinkedProgramsEmpty
            title="Enrollment required"
            description="Enroll in this course to access its Key Concepts."
          />
        )
      ) : null}

      {activeTab === "practice-exams" ? (
        canAccessResources ? (
          <CoursePracticeExamsPanel programLinks={programLinks} courseId={course.id} />
        ) : (
          <LinkedProgramsEmpty
            title="Enrollment required"
            description="Enroll in this course to access its Practice Exams."
          />
        )
      ) : null}

      {activeTab === "past-papers" ? (
        canAccessResources ? (
          <CoursePastPapersPanel programLinks={programLinks} courseId={course.id} />
        ) : (
          <LinkedProgramsEmpty
            title="Enrollment required"
            description="Enroll in this course to access its Past Papers."
          />
        )
      ) : null}
    </div>
  );
}
