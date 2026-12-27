"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeDollarSign,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderPlus,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { CourseLinkedProgram } from "@/components/admin/key-concepts/admin-key-concepts-page";
import { SelectExistingQuestionbankModal } from "@/components/admin/courses/course-resource-picker-modals";
import { AdminIconAction } from "@/components/admin/shared/admin-icon-action";
import { AdminAddUserButton } from "@/components/admin/shared/admin-add-user-modal";
import { AdminModal } from "@/components/admin/shared/admin-modal";
import { PageHeader, PageLoader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { ROUTES } from "@/constants";
import { serializeRichText, richTextToPlain } from "@/lib/rich-text";
import { slugify } from "@/lib/slugify";
import {
  useAdminQuestionbank,
  useAdminSubjectsTree,
  useCourseQuestionbankItems,
  useCreateQbSubtopic,
  useCreateQbTopic,
  useDeleteQbSubtopic,
  useDeleteQbTopic,
  useRemoveCourseQuestionbankItem,
  useUpdateQbSubtopic,
  useUpdateQbTopic,
} from "@/hooks";
import type { ApiError } from "@/types";
import {
  ACCESS_TIER_ORDER,
  nextAccessBadge,
  normalizeAccessBadge,
  tierLabel,
} from "@/lib/access-tier";
import { formatMoney } from "@/lib/format";
import { studySetPrice, studySetRegularPrice } from "@/lib/study-set-pricing";
import type { QbAccessBadge, QbTopic } from "@/types/qb.types";
import { cn } from "@/utils";
import { AdminQbStudySetPricingModal } from "./admin-qb-study-set-pricing-modal";
import {
  AccessBadgePill,
  countByPaper,
  downloadExcelTemplate,
  downloadProgramQuestions,
  paperShortLabel,
  parsePaperNumber,
  resolvePaperConfig,
} from "./qb-admin-shared";

/** Strip leading "1. " / "1:" from stored titles so display stays clean. */
function topicDisplayName(title: string) {
  const plain = richTextToPlain(title) || title;
  return plain.replace(/^\s*\d+\s*[.:)\-–—]\s*/, "").trim() || plain;
}

/** Strip leading "1. " / "1.1 " / "A.1 - " style serial from study-set titles. */
function studySetBaseTitle(title: string) {
  const plain = richTextToPlain(title) || title;
  return (
    plain
      .replace(/^\s*\d+(\.\d+)?\s*[.:)\-–—]?\s*/, "")
      .replace(/^\s*[A-Za-z]\.\d+\s*[-–—]\s*/, "")
      .trim() || plain
  );
}

function studySetSerialLabel(topicNumber: number, studySetIndex: number) {
  return `${topicNumber}.${studySetIndex + 1}`;
}

export function AdminQuestionbankPage({
  courseId,
  embedded = false,
  linkedPrograms,
}: {
  courseId?: string;
  embedded?: boolean;
  linkedPrograms?: CourseLinkedProgram[];
} = {}) {
  const searchParams = useSearchParams();
  const { data: subjectsTree = [] } = useAdminSubjectsTree();

  const useLinkedOnly = Boolean(linkedPrograms);
  const [linkedProgramId, setLinkedProgramId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [programId, setProgramId] = useState("");

  useEffect(() => {
    const fromUrl = searchParams.get("programId");
    if (!fromUrl || subjectsTree.length === 0) return;
    for (const category of subjectsTree) {
      for (const subject of category.subjects) {
        const program = subject.programs.find((item) => item.id === fromUrl);
        if (program) {
          setCategoryId(category.id);
          setSubjectId(subject.id);
          setProgramId(program.id);
          return;
        }
      }
    }
  }, [searchParams, subjectsTree]);

  const effectiveCategoryId = categoryId || subjectsTree[0]?.id || "";
  const subjects = useMemo(() => {
    const category = subjectsTree.find((c) => c.id === effectiveCategoryId);
    return category?.subjects ?? [];
  }, [subjectsTree, effectiveCategoryId]);

  const effectiveSubjectId = subjectId || subjects[0]?.id || "";
  const programs = useMemo(() => {
    const subject = subjects.find((s) => s.id === effectiveSubjectId);
    return subject?.programs ?? [];
  }, [subjects, effectiveSubjectId]);

  const effectiveProgramId = useLinkedOnly
    ? linkedProgramId || linkedPrograms?.[0]?.id || ""
    : programId || programs[0]?.id || "";
  const selectedProgram = useLinkedOnly
    ? linkedPrograms?.find((p) => p.id === effectiveProgramId) ?? linkedPrograms?.[0]
    : programs.find((p) => p.id === effectiveProgramId) ?? programs[0];
  const { data: topics = [], isLoading, error, refetch, isFetching } = useAdminQuestionbank(
    effectiveProgramId || undefined
  );

  const programStats = useMemo(() => {
    let subtopics = 0;
    let questions = 0;
    let hiddenQuestions = 0;
    let freeSets = 0;
    let paidSets = 0;
    let unpricedPaidSets = 0;
    for (const topic of topics) {
      for (const sub of topic.subtopics) {
        subtopics += 1;
        const badge = normalizeAccessBadge(sub.badge);
        if (badge === "FREE") freeSets += 1;
        else {
          paidSets += 1;
          if (studySetPrice(sub) == null) unpricedPaidSets += 1;
        }
        for (const q of sub.questions ?? []) {
          questions += 1;
          if (!q.isActive) hiddenQuestions += 1;
        }
      }
    }
    return {
      topics: topics.length,
      subtopics,
      questions,
      hiddenQuestions,
      freeSets,
      paidSets,
      unpricedPaidSets,
      hiddenTopics: topics.filter((t) => !t.isActive).length,
    };
  }, [topics]);

  const [collapsedTopics, setCollapsedTopics] = useState<Record<string, boolean>>({});

  const toggleTopic = (id: string) => {
    setCollapsedTopics((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const createTopic = useCreateQbTopic();
  const updateTopic = useUpdateQbTopic();
  const deleteTopic = useDeleteQbTopic();
  const createSubtopic = useCreateQbSubtopic();
  const updateSubtopic = useUpdateQbSubtopic();
  const deleteSubtopic = useDeleteQbSubtopic();

  const [selectExistingOpen, setSelectExistingOpen] = useState(false);
  const [courseListOpen, setCourseListOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { data: courseQbData } = useCourseQuestionbankItems(courseId);
  const removeCourseQbItem = useRemoveCourseQuestionbankItem(courseId ?? "");
  const [modal, setModal] = useState<
    | null
    | { kind: "topic"; editId?: string }
    | { kind: "subtopic"; topicId: string; editId?: string }
  >(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [accessBadge, setAccessBadge] = useState<QbAccessBadge>("FREE");
  const [priceInput, setPriceInput] = useState("");
  const [regularPriceInput, setRegularPriceInput] = useState("");
  const [durationInput, setDurationInput] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pricingFor, setPricingFor] = useState<{ subtopicId: string; displayTitle: string } | null>(
    null
  );
  const pricingSubtopic = useMemo(() => {
    if (!pricingFor) return null;
    for (const topic of topics) {
      const match = topic.subtopics.find((sub) => sub.id === pricingFor.subtopicId);
      if (match) return match;
    }
    return null;
  }, [pricingFor, topics]);

  const busy =
    createTopic.isPending ||
    updateTopic.isPending ||
    deleteTopic.isPending ||
    createSubtopic.isPending ||
    updateSubtopic.isPending ||
    deleteSubtopic.isPending;

  const openEditTopic = (topic: QbTopic) => {
    setActionError(null);
    setModal({ kind: "topic", editId: topic.id });
    setTitle(richTextToPlain(topic.title) || topic.title);
    setSlug(topic.slug);
    setDescription(topic.description ?? "");
  };

  const openEditSubtopic = (topicId: string, subtopic: QbTopic["subtopics"][number]) => {
    setActionError(null);
    setModal({ kind: "subtopic", topicId, editId: subtopic.id });
    setTitle(richTextToPlain(subtopic.title) || subtopic.title);
    setSlug(subtopic.slug);
    setDescription(subtopic.description ?? "");
    setAccessBadge(normalizeAccessBadge(subtopic.badge));
    const price = studySetPrice(subtopic);
    const regular = studySetRegularPrice(subtopic);
    setPriceInput(price != null ? String(price) : "");
    setRegularPriceInput(regular != null ? String(regular) : "");
    setDurationInput(subtopic.accessDurationDays ? String(subtopic.accessDurationDays) : "");
  };

  const resetPricingInputs = () => {
    setPriceInput("");
    setRegularPriceInput("");
    setDurationInput("");
  };

  /** Validated price fields for the add/edit modal (only sent for paid sets). */
  const readPricingInputs = () => {
    const money = /^\d+(\.\d{1,2})?$/;
    const price = priceInput.trim();
    const regular = regularPriceInput.trim();
    const days = durationInput.trim();
    if (price && !money.test(price)) throw new Error("Enter a valid price, e.g. 199 or 199.50.");
    if (regular && !money.test(regular)) throw new Error("Enter a valid regular price.");
    if (days && (!/^\d+$/.test(days) || Number(days) < 1 || Number(days) > 3650)) {
      throw new Error("Access days must be 1–3650, or blank for lifetime.");
    }
    if (price && regular && Number(regular) <= Number(price)) {
      throw new Error("Regular price should be higher than the price (or leave it blank).");
    }
    return {
      price: price ? Number(price) : null,
      regularPrice: regular ? Number(regular) : null,
      accessDurationDays: days ? Number(days) : null,
    };
  };

  const toggleTopicVisibility = (topic: QbTopic) => {
    const hiding = topic.isActive;
    if (
      hiding &&
      !window.confirm(
        `Hide topic "${topic.title}" from students? Study sets inside stay saved.`
      )
    ) {
      return;
    }
    void updateTopic.mutateAsync({
      id: topic.id,
      payload: { isActive: !topic.isActive },
    });
  };

  const toggleSubtopicVisibility = (subtopic: QbTopic["subtopics"][number]) => {
    const hiding = subtopic.isActive;
    if (
      hiding &&
      !window.confirm(
        `Hide study set "${subtopic.title}" from students? Questions stay saved.`
      )
    ) {
      return;
    }
    void updateSubtopic.mutateAsync({
      id: subtopic.id,
      payload: { isActive: !subtopic.isActive },
    });
  };

  const toggleSubtopicAccessBadge = async (
    subtopic: QbTopic["subtopics"][number],
    displayTitle: string
  ) => {
    const next = nextAccessBadge(subtopic.badge);
    try {
      await updateSubtopic.mutateAsync({
        id: subtopic.id,
        payload: { badge: next },
      });
      // Going Gold without a price would leave the set unbuyable — ask for one right away.
      if (next !== "FREE" && studySetPrice(subtopic) == null) {
        setPricingFor({ subtopicId: subtopic.id, displayTitle });
      }
    } catch (err) {
      window.alert((err as ApiError)?.message || "Failed to change access");
    }
  };

  const onSave = async () => {
    if (!modal) return;
    setActionError(null);
    try {
      if (modal.kind === "topic") {
        if (!effectiveProgramId) throw new Error("Select a program first");
        const cleanTitle = richTextToPlain(title.trim()) || title.trim();
        const payload = {
          title: cleanTitle,
          slug: slug.trim() || slugify(cleanTitle),
          description: serializeRichText(description) || undefined,
        };
        if (modal.editId) {
          await updateTopic.mutateAsync({ id: modal.editId, payload });
        } else {
          await createTopic.mutateAsync({
            programId: effectiveProgramId,
            ...payload,
            number: (topics.length || 0) + 1,
            order: topics.length,
          });
        }
      }
      if (modal.kind === "subtopic") {
        const parentTopic = topics.find((t) => t.id === modal.topicId);
        const cleanTitle = studySetBaseTitle(title.trim()) || title.trim();
        const payload = {
          title: cleanTitle,
          slug: slug.trim() || slugify(cleanTitle),
          description: serializeRichText(description) || undefined,
          badge: accessBadge,
          ...(accessBadge !== "FREE" ? readPricingInputs() : {}),
        };
        if (modal.editId) {
          await updateSubtopic.mutateAsync({ id: modal.editId, payload });
        } else {
          await createSubtopic.mutateAsync({
            topicId: modal.topicId,
            ...payload,
            // Backend also forces last order; send length as a hint for older APIs.
            order: parentTopic?.subtopics.length ?? 0,
          });
        }
      }
      setModal(null);
    } catch (err) {
      setActionError((err as ApiError)?.message || "Failed to save");
    }
  };

  if (useLinkedOnly && (!linkedPrograms || linkedPrograms.length === 0)) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
        <p className="text-sm font-semibold text-foreground">No subjects linked to this course yet</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Link at least one subject under the Subjects tab first to manage its Question Bank.
        </p>
      </div>
    );
  }

  if (isLoading && topics.length === 0 && (useLinkedOnly ? (linkedPrograms?.length ?? 0) > 0 : programs.length > 0)) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Questionbank"
          description="Manage topics and study sets."
          className="mb-0"
        />
        <PageLoader label="Loading questionbank..." />
      </div>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="border-b border-border px-5 py-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <PageHeader
              title="Questionbank"
              description="Pick a subject, manage topics & study sets, then open a study set to manage Paper 1 / 2 / 3 questions."
              className="mb-0"
            />
            <div className="flex flex-wrap items-center gap-2">
              <AdminAddUserButton
                defaultGrantPractice
                defaultProgramId={effectiveProgramId}
              />
              <AdminIconAction
                label="Refresh"
                icon={RefreshCw}
                tone="primary"
                disabled={isFetching}
                onClick={() => void refetch()}
                className={isFetching ? "animate-spin" : undefined}
              />
              <Button type="button" size="sm" variant="outline" onClick={downloadExcelTemplate}>
                <FileSpreadsheet className="h-4 w-4" />
                Download Template
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={topics.every((topic) =>
                  topic.subtopics.every((subtopic) => !(subtopic.questions?.length ?? 0))
                )}
                onClick={() =>
                  downloadProgramQuestions(selectedProgram?.name ?? "questionbank", topics)
                }
              >
                <Download className="h-4 w-4" />
                Download All Questions
              </Button>
              {courseId && linkedPrograms && linkedPrograms.length > 0 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!effectiveProgramId}
                  onClick={() => setSelectExistingOpen(true)}
                >
                  <FolderPlus className="h-4 w-4" />
                  Select & Add Existing
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                disabled={!effectiveProgramId}
                onClick={() => {
                  setModal({ kind: "topic" });
                  setTitle("");
                  setSlug("");
                  setDescription("");
                }}
              >
                <Plus className="h-4 w-4" />
                Add topic
              </Button>
            </div>
          </div>

          {notice ? (
            <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800">
              {notice}
            </div>
          ) : null}

          {courseId ? (
            <div className="mb-4 rounded-xl border border-border bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Selected Course Questions ({courseQbData?.items.length ?? 0})
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Select existing questions above or create new topics & questions below.
                  </p>
                </div>
                {(courseQbData?.items.length ?? 0) > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setCourseListOpen((prev) => !prev)}
                  >
                    {courseListOpen ? "Hide selected" : "View selected"}
                  </Button>
                ) : null}
              </div>
              {courseListOpen && (courseQbData?.items.length ?? 0) > 0 ? (
                <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto border-t border-border/60 pt-2">
                  {courseQbData?.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs"
                    >
                      <span className="min-w-0 flex-1 truncate text-foreground">
                        <span className="font-semibold">
                          Topic {item.question.subtopic.topic.number} · {richTextToPlain(item.question.subtopic.title)} · Q{item.question.number}:
                        </span>{" "}
                        {richTextToPlain(item.question.prompt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeCourseQbItem.mutate(item.questionId)}
                        disabled={removeCourseQbItem.isPending}
                        className="shrink-0 rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        title="Remove from course"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {!embedded ? (
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>Manage structure:</span>
              <Link href={ROUTES.admin.categories} className="font-semibold text-primary hover:underline">
                Curricula
              </Link>
              <Link href={ROUTES.admin.qbSubjects} className="font-semibold text-primary hover:underline">
                Subjects
              </Link>
              <span className="hidden text-border sm:inline">·</span>
              <span className="inline-flex flex-wrap items-center gap-1.5">
                Access:
                {ACCESS_TIER_ORDER.map((tier) => (
                  <AccessBadgePill key={tier} badge={tier} />
                ))}
              </span>
            </div>
          ) : null}

          {useLinkedOnly ? (
            <label className="block max-w-md space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Subject
              </span>
              <select
                value={effectiveProgramId}
                onChange={(e) => setLinkedProgramId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
              >
                {(linkedPrograms ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.subjectName} — {p.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Curriculum
              </span>
              <select
                value={effectiveCategoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubjectId("");
                  setProgramId("");
                }}
                className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
              >
                {subjectsTree.length === 0 ? <option value="">No curricula</option> : null}
                {subjectsTree.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Subject
              </span>
              <select
                value={effectiveSubjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setProgramId("");
                }}
                className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
              >
                {subjects.length === 0 ? <option value="">No subjects</option> : null}
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          )}

          {error ? (
            <p className="mt-2 text-sm text-accent">{(error as unknown as ApiError)?.message}</p>
          ) : null}

          {effectiveProgramId && selectedProgram ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/15 bg-primary-muted/40 px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>
                  <strong className="text-foreground">{programStats.topics}</strong> topics
                </span>
                <span>
                  <strong className="text-foreground">{programStats.subtopics}</strong> study sets
                </span>
                <span>
                  <strong className="text-foreground">{programStats.questions}</strong> questions
                  {programStats.hiddenQuestions > 0
                    ? ` (${programStats.hiddenQuestions} hidden)`
                    : ""}
                </span>
                <span>
                  Access: <strong className="text-foreground">{programStats.freeSets}</strong> free ·{" "}
                  <strong className="text-foreground">{programStats.paidSets}</strong> paid
                </span>
                {programStats.unpricedPaidSets > 0 ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-accent">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                    {programStats.unpricedPaidSets} Gold set
                    {programStats.unpricedPaidSets === 1 ? "" : "s"} without a price
                  </span>
                ) : null}
              </div>
              <Button asChild size="sm" variant="outline" className="border-primary/30">
                <Link
                  href={ROUTES.subjectQuestionbank(selectedProgram.slug)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Preview as student
                </Link>
              </Button>
            </div>
          ) : null}
        </div>

        <div className="space-y-3 p-4 md:p-5">
          {topics.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
              No topics yet. Add a topic to create study sets.
            </div>
          ) : null}

          {topics.map((topic, topicIndex) => {
            const isTopicOpen = !collapsedTopics[topic.id];
            return (
              <div
                key={topic.id}
                className={cn(
                  "overflow-hidden rounded-xl border border-border bg-primary-muted/20",
                  !topic.isActive && "border-dashed opacity-80"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    onClick={() => toggleTopic(topic.id)}
                    aria-expanded={isTopicOpen}
                  >
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-primary transition",
                        isTopicOpen ? "rotate-0" : "-rotate-90"
                      )}
                    />
                    <p className="text-sm font-bold text-foreground md:text-base">
                      {topic.number ?? topicIndex + 1}. {topicDisplayName(topic.title)}
                    </p>
                    <span className="text-xs text-muted-foreground">
                      ({topic.subtopics.length} study sets)
                    </span>
                    {!topic.isActive ? (
                      <span className="rounded-md bg-[#fff1ee] px-1.5 py-0.5 text-[10px] font-bold uppercase text-accent">
                        Hidden
                      </span>
                    ) : null}
                  </button>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setModal({ kind: "subtopic", topicId: topic.id });
                        setTitle("");
                        setSlug("");
                        setDescription("");
                        setAccessBadge("FREE");
                        resetPricingInputs();
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      Add study set
                    </Button>
                    <button
                      type="button"
                      className="rounded-md p-2 text-muted-foreground transition hover:bg-primary-muted hover:text-primary"
                      title="Edit topic"
                      onClick={() => openEditTopic(topic)}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="rounded-md p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      title={topic.isActive ? "Hide topic" : "Show topic"}
                      onClick={() => toggleTopicVisibility(topic)}
                    >
                      {topic.isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-accent" />}
                    </button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-accent"
                      onClick={() => {
                        if (window.confirm(`Delete topic "${topic.title}"?`)) {
                          void deleteTopic.mutateAsync(topic.id);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {isTopicOpen ? (
                  <div className="space-y-2 border-t border-border bg-card/60 p-3">
                    {topic.subtopics.length === 0 ? (
                      <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                        No study sets yet.
                      </p>
                    ) : null}

                    {topic.subtopics.map((sub, subIndex) => {
                      const paperCounts = countByPaper(sub.questions);
                      const subPaperConfig = resolvePaperConfig(sub.paperCount, sub.paperConfig);
                      const paperSummary = Object.keys(paperCounts)
                        .sort((a, b) => parsePaperNumber(a) - parsePaperNumber(b))
                        .map(
                          (key) =>
                            `${paperShortLabel(key, subPaperConfig)}: ${paperCounts[key] ?? 0}`
                        )
                        .join(" · ");
                      const total = sub.questions?.length ?? 0;
                      const manageHref = ROUTES.admin.qbStudySet(sub.id, effectiveProgramId);
                      const topicNumber = topic.number ?? topicIndex + 1;
                      const serial = studySetSerialLabel(topicNumber, subIndex);
                      const displayTitle = `${serial} ${studySetBaseTitle(sub.title)}`;
                      const isPaidSet = normalizeAccessBadge(sub.badge) !== "FREE";
                      const price = studySetPrice(sub);
                      const holders = sub.activeAccessCount ?? 0;

                      return (
                        <div
                          key={sub.id}
                          className={cn(
                            "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-card px-3 py-3",
                            !sub.isActive && "border-dashed opacity-70"
                          )}
                        >
                          <Link
                            href={manageHref}
                            className="group flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <ChevronRight className="h-4 w-4 shrink-0 text-primary transition group-hover:translate-x-0.5" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-foreground group-hover:text-primary">
                                  {displayTitle}
                                </p>
                                <AccessBadgePill badge={sub.badge} />
                                <span className="text-xs text-muted-foreground">({total})</span>
                                {!sub.isActive ? (
                                  <span className="rounded-md bg-[#fff1ee] px-1.5 py-0.5 text-[10px] font-bold uppercase text-accent">
                                    Hidden
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {paperSummary || "No questions"} — click to manage questions
                              </p>
                            </div>
                          </Link>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="border-primary/30 text-primary"
                              disabled={updateSubtopic.isPending}
                              title={`Cycle access → ${tierLabel(nextAccessBadge(sub.badge))}`}
                              onClick={() => void toggleSubtopicAccessBadge(sub, displayTitle)}
                            >
                              <AccessBadgePill badge={sub.badge} />
                              <span className="ml-1">
                                Set {tierLabel(nextAccessBadge(sub.badge)).replace(/^ALT\s+/, "")}
                              </span>
                            </Button>
                            {isPaidSet ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className={cn(
                                  price != null
                                    ? "border-[#d4a017]/50 bg-[#fffbeb] text-[#92400e] hover:bg-[#fef3c7]"
                                    : "border-accent/40 text-accent hover:bg-accent/5"
                                )}
                                title="Set price, add a manual payment, or manage who has access"
                                onClick={() =>
                                  setPricingFor({ subtopicId: sub.id, displayTitle })
                                }
                              >
                                {price != null ? (
                                  <BadgeDollarSign className="h-4 w-4" />
                                ) : (
                                  <AlertTriangle className="h-4 w-4" />
                                )}
                                {price != null ? formatMoney(price) : "Set price"}
                                {holders > 0 ? (
                                  <span className="rounded-full bg-white/80 px-1.5 text-[10px] font-bold text-foreground">
                                    {holders} {holders === 1 ? "buyer" : "buyers"}
                                  </span>
                                ) : null}
                              </Button>
                            ) : null}
                            <Button asChild size="sm">
                              <Link href={manageHref}>Manage questions</Link>
                            </Button>
                            {selectedProgram?.slug ? (
                              <Button asChild size="sm" variant="outline">
                                <Link
                                  href={ROUTES.subjectQuestionbankStudy(
                                    selectedProgram.slug,
                                    sub.slug
                                  )}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Preview
                                </Link>
                              </Button>
                            ) : null}
                            <button
                              type="button"
                              className="rounded-md p-2 text-muted-foreground transition hover:bg-primary-muted hover:text-primary"
                              title="Edit study set"
                              onClick={() => openEditSubtopic(topic.id, sub)}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              className="rounded-md p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                              title={sub.isActive ? "Hide study set" : "Show study set"}
                              onClick={() => toggleSubtopicVisibility(sub)}
                            >
                              {sub.isActive ? (
                                <Eye className="h-4 w-4" />
                              ) : (
                                <EyeOff className="h-4 w-4 text-accent" />
                              )}
                            </button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="text-accent"
                              onClick={() => {
                                if (window.confirm(`Delete "${sub.title}"?`)) {
                                  void deleteSubtopic.mutateAsync(sub.id);
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <AdminModal
        open={Boolean(modal)}
        title={
          modal?.kind === "topic"
            ? modal.editId
              ? "Edit topic"
              : "Add topic"
            : modal?.editId
              ? "Edit study set"
              : "Add study set"
        }
        description={
          modal?.kind === "subtopic"
            ? modal.editId
              ? "ALT Free is open practice. ALT Gold sets are sold one by one at the price you set."
              : "Serial number is assigned automatically (e.g. 1.1, 1.2 under topic 1) and the new study set is added last."
            : "Visible on the public Questionbank."
        }
        onClose={() => !busy && setModal(null)}
        className="sm:max-w-xl"
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setModal(null)}>
              Cancel
            </Button>
            <Button type="button" disabled={busy} onClick={() => void onSave()}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </div>
        }
      >
        {actionError ? <p className="mb-3 text-sm text-accent">{actionError}</p> : null}
        <div className="space-y-4">
          {modal?.kind === "subtopic" && !modal.editId ? (
            <p className="rounded-lg border border-primary/20 bg-primary-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Next serial:{" "}
              <strong className="text-foreground">
                {(() => {
                  const parent = topics.find((t) => t.id === modal.topicId);
                  if (!parent) return "—";
                  const topicNumber =
                    parent.number ??
                    Math.max(1, topics.findIndex((t) => t.id === parent.id) + 1);
                  return studySetSerialLabel(topicNumber, parent.subtopics.length);
                })()}
              </strong>{" "}
              — enter title only (e.g. Linear Equations). Number is automatic.
            </p>
          ) : null}
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Title</span>
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!modal?.editId) setSlug(slugify(e.target.value));
              }}
              placeholder={
                modal?.kind === "subtopic" ? "e.g. Linear Equations" : undefined
              }
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Slug</span>
            <Input value={slug} onChange={(e) => setSlug(e.target.value)} />
          </label>
          {modal?.kind === "subtopic" ? (
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Access</span>
              <select
                value={accessBadge}
                onChange={(e) => setAccessBadge(e.target.value as QbAccessBadge)}
                className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
              >
                {ACCESS_TIER_ORDER.map((tier) => (
                  <option key={tier} value={tier}>
                    {tierLabel(tier)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {modal?.kind === "subtopic" && accessBadge !== "FREE" ? (
            <div className="space-y-3 rounded-xl border border-[#f5d48a] bg-[#fffbeb]/60 p-3">
              <p className="text-xs font-semibold text-[#92400e]">
                Price for this study set — students who pay unlock only this set.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Price (৳)</span>
                  <Input
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    inputMode="decimal"
                    placeholder="e.g. 199"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Regular price (৳)</span>
                  <Input
                    value={regularPriceInput}
                    onChange={(e) => setRegularPriceInput(e.target.value)}
                    inputMode="decimal"
                    placeholder="Optional"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Access days</span>
                  <Input
                    value={durationInput}
                    onChange={(e) => setDurationInput(e.target.value)}
                    inputMode="numeric"
                    placeholder="Blank = lifetime"
                  />
                </label>
              </div>
              {!priceInput.trim() ? (
                <p className="text-[11px] font-semibold text-accent">
                  Without a price students can’t buy this set — only a manual grant unlocks it.
                </p>
              ) : null}
            </div>
          ) : null}
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Description</span>
            <RichTextEditor value={description} onChange={setDescription} />
          </label>
        </div>
      </AdminModal>

      <AdminQbStudySetPricingModal
        open={Boolean(pricingFor)}
        onClose={() => setPricingFor(null)}
        subtopic={pricingSubtopic}
        displayTitle={pricingFor?.displayTitle ?? ""}
      />

      {courseId && linkedPrograms ? (
        <SelectExistingQuestionbankModal
          open={selectExistingOpen}
          onClose={() => setSelectExistingOpen(false)}
          courseId={courseId}
          linkedPrograms={linkedPrograms}
          initialProgramId={effectiveProgramId}
          alreadyInCourseIds={new Set(courseQbData?.questionIds ?? [])}
          onSuccess={(msg) => setNotice(msg)}
        />
      ) : null}
    </>
  );
}
