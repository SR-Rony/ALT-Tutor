"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, FileText, FolderPlus, ImageIcon, Pencil, Plus, RefreshCw, Trash2, Upload, Video, X } from "lucide-react";
import { SelectExistingKeyConceptsModal } from "@/components/admin/courses/course-resource-picker-modals";
import { AdminIconAction } from "@/components/admin/shared/admin-icon-action";
import { AdminAddUserButton } from "@/components/admin/shared/admin-add-user-modal";
import { AdminModal } from "@/components/admin/shared/admin-modal";
import { PageHeader, PageLoader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { ROUTES } from "@/constants";
import { isRichTextEmpty, serializeRichText } from "@/lib/rich-text";
import {
  useAdminKeyConcepts,
  useAdminQuestionbank,
  useAdminSubjectsTree,
  useCreateKeyConceptLesson,
  useDeleteKeyConceptLesson,
  useUpdateKeyConceptLesson,
} from "@/hooks";
import { normalizeAccessBadge, tierLabel } from "@/lib/access-tier";
import { slugify } from "@/lib/slugify";
import { uploadService } from "@/services/upload.service";
import type { ApiError } from "@/types";
import type {
  KeyConceptContentType,
  KeyConceptLesson,
} from "@/types/key-concept.types";
import type { QbAccessBadge } from "@/types/qb.types";
import { cn, compareByOrderThenNaturalTitle } from "@/utils";

const TIERS: QbAccessBadge[] = ["FREE", "GOLD"];

export type CourseLinkedProgram = {
  id: string;
  name: string;
  slug: string;
  subjectName: string;
};

type AdminKeyConceptsPageProps = {
  /** When set, lessons are scoped to this course workspace. */
  courseId?: string;
  /** Restrict program picker to these linked programs (course embed). */
  linkedPrograms?: CourseLinkedProgram[];
  /** Hide standalone page chrome when embedded in course wizard. */
  embedded?: boolean;
};

function contentLabel(type: KeyConceptContentType) {
  if (type === "VIDEO") return "Video";
  if (type === "MIXED") return "Mixed";
  if (type === "PDF") return "PDF";
  return "Article";
}

function formatDuration(sec?: number | null) {
  if (sec == null || sec <= 0) return null;
  const m = Math.round(sec / 60);
  return `${m} min`;
}

export function AdminKeyConceptsPage({
  courseId,
  linkedPrograms,
  embedded = false,
}: AdminKeyConceptsPageProps = {}) {
  const { data: subjectsTree = [] } = useAdminSubjectsTree();
  const [categoryId, setCategoryId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [linkedProgramId, setLinkedProgramId] = useState("");

  const useLinkedOnly = Boolean(courseId && linkedPrograms);

  const effectiveCategoryId = categoryId || subjectsTree[0]?.id || "";
  const subjects = useMemo(() => {
    return subjectsTree.find((c) => c.id === effectiveCategoryId)?.subjects ?? [];
  }, [subjectsTree, effectiveCategoryId]);
  const effectiveSubjectId = subjectId || subjects[0]?.id || "";
  const programs = useMemo(() => {
    return subjects.find((s) => s.id === effectiveSubjectId)?.programs ?? [];
  }, [subjects, effectiveSubjectId]);

  useEffect(() => {
    if (!useLinkedOnly || !linkedPrograms?.length) return;
    if (!linkedProgramId || !linkedPrograms.some((p) => p.id === linkedProgramId)) {
      setLinkedProgramId(linkedPrograms[0].id);
    }
  }, [useLinkedOnly, linkedPrograms, linkedProgramId]);

  const effectiveProgramId = useLinkedOnly
    ? linkedProgramId || linkedPrograms?.[0]?.id || ""
    : programs[0]?.id || "";
  const selectedProgram = useLinkedOnly
    ? linkedPrograms?.find((p) => p.id === effectiveProgramId)
    : programs[0];

  const { data, isLoading, error, refetch, isFetching } = useAdminKeyConcepts(
    effectiveProgramId || undefined,
    courseId
  );
  const { data: qbTopics = [] } = useAdminQuestionbank(effectiveProgramId || undefined);
  const createLesson = useCreateKeyConceptLesson();
  const updateLesson = useUpdateKeyConceptLesson();
  const deleteLesson = useDeleteKeyConceptLesson();

  const lessons = useMemo(
    () => [...(data?.lessons ?? [])].sort(compareByOrderThenNaturalTitle),
    [data?.lessons]
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [selectExistingOpen, setSelectExistingOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [summary, setSummary] = useState("");
  const [topicId, setTopicId] = useState("");
  const [subtopicId, setSubtopicId] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [allowPdfNewTab, setAllowPdfNewTab] = useState(false);
  const [noteImageUrl, setNoteImageUrl] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState("");
  const [durationSec, setDurationSec] = useState("480");
  const [accessTier, setAccessTier] = useState<QbAccessBadge>("FREE");
  const [isPublished, setIsPublished] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [activeNoteTab, setActiveNoteTab] = useState<"text" | "pdf" | "image">("text");

  const busy =
    createLesson.isPending ||
    updateLesson.isPending ||
    deleteLesson.isPending ||
    uploadingPdf ||
    uploadingImage ||
    uploadingThumbnail;

  const selectedTopic = qbTopics.find((t) => t.id === topicId);
  const subtopics = selectedTopic?.subtopics ?? [];

  useEffect(() => {
    if (!modalOpen || editId) return;
    if (!title.trim()) return;
    setSlug(slugify(title));
  }, [title, modalOpen, editId]);

  const resetForm = () => {
    setEditId(null);
    setTitle("");
    setSlug("");
    setSummary("");
    setTopicId(qbTopics[0]?.id ?? "");
    setSubtopicId("");
    setVideoUrl("");
    setPdfUrl("");
    setAllowPdfNewTab(false);
    setNoteImageUrl("");
    setThumbnailUrl("");
    setBodyMarkdown("");
    setDurationSec("480");
    setAccessTier("FREE");
    setIsPublished(false);
    setUploadingPdf(false);
    setUploadingImage(false);
    setUploadingThumbnail(false);
    setActionError(null);
  };

  const openCreate = () => {
    resetForm();
    setTopicId(qbTopics[0]?.id ?? "");
    setModalOpen(true);
  };

  const openEdit = (item: KeyConceptLesson) => {
    setEditId(item.id);
    setTitle(item.title);
    setSlug(item.slug);
    setSummary(item.summary ?? "");
    setTopicId(item.topicId || item.topic?.id || "");
    setSubtopicId(item.subtopicId || item.subtopic?.id || "");
    setVideoUrl(item.videoUrl ?? "");
    setPdfUrl(item.pdfUrl ?? "");
    setAllowPdfNewTab(Boolean(item.allowPdfNewTab));
    setNoteImageUrl(item.noteImageUrl ?? "");
    setThumbnailUrl(item.thumbnailUrl ?? "");
    setBodyMarkdown(item.bodyMarkdown ?? "");
    setDurationSec(item.durationSec != null ? String(item.durationSec) : "");
    setAccessTier(normalizeAccessBadge(item.accessTier));
    setIsPublished(Boolean(item.isPublished));
    setActionError(null);
    setModalOpen(true);
  };

  const onUploadPdf = async (file: File) => {
    setUploadingPdf(true);
    setActionError(null);
    try {
      const result = await uploadService.upload(file, "lessons");
      setPdfUrl(result.url);
    } catch (err) {
      setActionError((err as ApiError)?.message || "PDF upload failed");
    } finally {
      setUploadingPdf(false);
    }
  };

  const onUploadImage = async (file: File) => {
    setUploadingImage(true);
    setActionError(null);
    try {
      const result = await uploadService.upload(file, "lessons");
      setNoteImageUrl(result.url);
    } catch (err) {
      setActionError((err as ApiError)?.message || "Image upload failed");
    } finally {
      setUploadingImage(false);
    }
  };

  const onUploadThumbnail = async (file: File) => {
    setUploadingThumbnail(true);
    setActionError(null);
    try {
      const result = await uploadService.upload(file, "lessons");
      setThumbnailUrl(result.url);
    } catch (err) {
      setActionError((err as ApiError)?.message || "Thumbnail upload failed");
    } finally {
      setUploadingThumbnail(false);
    }
  };

  const onSave = async () => {
    if (!title.trim() || !slug.trim()) {
      setActionError("Title and slug are required");
      return;
    }
    if (!topicId) {
      setActionError("Select a topic");
      return;
    }
    if (!effectiveProgramId) {
      setActionError("Select a program first");
      return;
    }

    const hasVideo = Boolean(videoUrl.trim());
    const hasPdf = Boolean(pdfUrl.trim());
    const hasText = !isRichTextEmpty(bodyMarkdown);
    const hasImage = Boolean(noteImageUrl.trim());
    const hasNotes = hasPdf || hasText || hasImage;

    let resolvedContentType: KeyConceptContentType = "ARTICLE";
    if (hasVideo && hasNotes) {
      resolvedContentType = "MIXED";
    } else if (hasVideo && !hasNotes) {
      resolvedContentType = "VIDEO";
    } else if (hasPdf && !hasText && !hasImage) {
      resolvedContentType = "PDF";
    } else {
      resolvedContentType = "ARTICLE";
    }

    setActionError(null);
    const duration = durationSec.trim() ? Number.parseInt(durationSec, 10) : undefined;
    try {
      if (editId) {
        await updateLesson.mutateAsync({
          id: editId,
          payload: {
            title: title.trim(),
            slug: slug.trim(),
            topicId,
            contentType: resolvedContentType,
            accessTier,
            isPublished,
            subtopicId: subtopicId ? subtopicId : null,
            summary: summary.trim() || null,
            videoUrl: videoUrl.trim() || null,
            pdfUrl: pdfUrl.trim() || null,
            allowPdfNewTab,
            noteImageUrl: noteImageUrl.trim() || null,
            thumbnailUrl: thumbnailUrl.trim() || null,
            bodyMarkdown: hasText ? serializeRichText(bodyMarkdown) || null : null,
            durationSec: Number.isFinite(duration) ? duration! : null,
          },
        });
      } else {
        await createLesson.mutateAsync({
          programId: effectiveProgramId,
          ...(courseId ? { courseId } : {}),
          title: title.trim(),
          slug: slug.trim(),
          summary: summary.trim() || undefined,
          topicId,
          subtopicId: subtopicId || undefined,
          contentType: resolvedContentType,
          videoUrl: videoUrl.trim() || undefined,
          pdfUrl: pdfUrl.trim() || undefined,
          allowPdfNewTab,
          noteImageUrl: noteImageUrl.trim() || undefined,
          thumbnailUrl: thumbnailUrl.trim() || undefined,
          bodyMarkdown: hasText ? serializeRichText(bodyMarkdown) || undefined : undefined,
          durationSec: Number.isFinite(duration) ? duration : undefined,
          accessTier,
          isPublished,
        });
      }
      setModalOpen(false);
      resetForm();
    } catch (err) {
      setActionError((err as ApiError)?.message || "Failed to save lesson");
    }
  };

  if (useLinkedOnly && (!linkedPrograms || linkedPrograms.length === 0)) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Link at least one subject program in the Subjects tab before creating Key Concepts for this
        course.
      </div>
    );
  }

  if (isLoading && lessons.length === 0 && Boolean(effectiveProgramId)) {
    return (
      <div className="space-y-6">
        {!embedded ? (
          <PageHeader
            title="Key Concepts"
            description="Short lessons (article / video). Practice links go to the Questionbank."
            className="mb-0"
          />
        ) : null}
        <PageLoader label="Loading key concepts..." />
      </div>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="border-b border-border px-5 py-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            {!embedded ? (
              <PageHeader
                title="Key Concepts"
                description="Create short lessons with a preview link. Article, video, mixed, or PDF."
                className="mb-0"
              />
            ) : (
              <div>
                <h3 className="text-base font-bold text-foreground">Course Key Concepts</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Lessons created here belong to this course only.
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {!embedded ? (
                <AdminAddUserButton
                  defaultGrantPractice
                  defaultProgramId={effectiveProgramId}
                />
              ) : null}
              <AdminIconAction
                label="Refresh"
                icon={RefreshCw}
                tone="primary"
                disabled={isFetching}
                onClick={() => void refetch()}
                className={isFetching ? "animate-spin" : undefined}
              />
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
                disabled={!effectiveProgramId || qbTopics.length === 0}
                onClick={openCreate}
              >
                <Plus className="h-4 w-4" />
                New lesson
              </Button>
            </div>
          </div>

          {notice ? (
            <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800">
              {notice}
            </div>
          ) : null}

          {useLinkedOnly ? (
            <label className="block max-w-md space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Linked subject program
              </span>
              <select
                value={effectiveProgramId}
                onChange={(e) => setLinkedProgramId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
              >
                {(linkedPrograms ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.subjectName} · {p.name}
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
                  }}
                  className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
                >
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
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
                >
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
            <p className="mt-2 text-sm text-accent">
              {(error as unknown as ApiError)?.message}
            </p>
          ) : null}
          {selectedProgram ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Student hub:{" "}
              <Link
                href={ROUTES.subjectResource(selectedProgram.slug, "key-concepts")}
                className="font-semibold text-primary hover:underline"
                target="_blank"
              >
                /subjects/{selectedProgram.slug}/key-concepts
              </Link>
            </p>
          ) : null}
          {qbTopics.length === 0 && effectiveProgramId ? (
            <p className="mt-2 text-sm text-accent">
              No Questionbank topics yet — add topics before creating lessons.
            </p>
          ) : null}
        </div>

        <div className="space-y-3 p-5">
          {lessons.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              No key concept lessons yet. Create one with a short form.
            </p>
          ) : null}
          {lessons.map((item) => (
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
                    {contentLabel(item.contentType)}
                  </span>
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                    {tierLabel(item.accessTier)}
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
                  {item.topic?.title ?? "Topic"}
                  {item.subtopic ? ` · ${item.subtopic.title}` : ""}
                  {formatDuration(item.durationSec)
                    ? ` · ${formatDuration(item.durationSec)}`
                    : ""}{" "}
                  · {item.slug}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {selectedProgram && item.isPublished ? (
                  <Link
                    href={ROUTES.subjectResource(selectedProgram.slug, "key-concepts")}
                    className="rounded-md px-2 py-1 text-xs font-semibold text-primary hover:underline"
                    target="_blank"
                    title="Preview student hub"
                  >
                    Preview
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="rounded-md p-2 text-muted-foreground hover:bg-primary-muted hover:text-primary"
                  title="Edit"
                  onClick={() => openEdit(item)}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                  title={item.isPublished ? "Unpublish" : "Publish"}
                  disabled={busy}
                  onClick={() =>
                    void updateLesson.mutateAsync({
                      id: item.id,
                      payload: { isPublished: !item.isPublished },
                    })
                  }
                >
                  {item.isPublished ? (
                    <Eye className="h-4 w-4" />
                  ) : (
                    <EyeOff className="h-4 w-4 text-accent" />
                  )}
                </button>
                <button
                  type="button"
                  className="rounded-md p-2 text-accent hover:bg-[#fff1ee]"
                  title="Delete"
                  onClick={() => {
                    if (window.confirm(`Delete "${item.title}"?`)) {
                      void deleteLesson.mutateAsync(item.id);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <AdminModal
        open={modalOpen}
        title={editId ? "Edit lesson" : "New lesson"}
        description="Short form — basics, content, publish"
        onClose={() => !busy && setModalOpen(false)}
        className="sm:max-w-2xl"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" disabled={busy} onClick={() => void onSave()}>
              {busy ? "Saving…" : editId ? "Save lesson" : "Create lesson"}
            </Button>
          </div>
        }
      >
        {actionError ? (
          <p className="mb-3 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
            {actionError}
          </p>
        ) : null}

        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-semibold">Title</span>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Slug</span>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Access tier</span>
              <select
                value={accessTier}
                onChange={(e) => setAccessTier(e.target.value as QbAccessBadge)}
                className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
              >
                {TIERS.map((t) => (
                  <option key={t} value={t}>
                    {tierLabel(t)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Topic</span>
              <select
                value={topicId}
                onChange={(e) => {
                  setTopicId(e.target.value);
                  setSubtopicId("");
                }}
                className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
              >
                <option value="">Select topic</option>
                {qbTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Subtopic (optional)</span>
              <select
                value={subtopicId}
                onChange={(e) => setSubtopicId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
              >
                <option value="">None</option>
                {subtopics.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Duration (seconds)</span>
              <Input
                type="number"
                min={0}
                value={durationSec}
                onChange={(e) => setDurationSec(e.target.value)}
                placeholder="e.g. 480"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Summary</span>
            <Input
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="One-line student-facing blurb"
            />
          </label>

          {/* Thumbnail Image Section */}
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" />
                <span className="text-sm font-bold text-foreground">Lesson Thumbnail (optional)</span>
              </div>
              <span className="text-xs text-muted-foreground">Shown on Key Concepts card</span>
            </div>
            <Input
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="Paste thumbnail image URL or click Upload below…"
            />
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-semibold hover:bg-muted transition">
                <ImageIcon className="h-4 w-4" />
                {uploadingThumbnail ? "Uploading Thumbnail…" : "Upload Thumbnail"}
                <input
                  type="file"
                  className="hidden"
                  accept="image/*"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void onUploadThumbnail(file);
                    e.target.value = "";
                  }}
                />
              </label>
              {thumbnailUrl ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-accent hover:bg-accent/10"
                  onClick={() => setThumbnailUrl("")}
                >
                  <X className="mr-1 h-3.5 w-3.5" />
                  Remove Thumbnail
                </Button>
              ) : null}
            </div>
            {thumbnailUrl ? (
              <div className="relative mt-2 max-w-xs rounded-xl border border-border bg-muted/20 p-2">
                <img
                  src={thumbnailUrl}
                  alt="Thumbnail preview"
                  className="max-h-36 rounded-lg object-contain"
                />
              </div>
            ) : null}
          </div>

          {/* Video Section */}
          <div className="space-y-2 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2">
              <Video className="h-4 w-4 text-primary" />
              <span className="text-sm font-bold text-foreground">Video Lesson (optional)</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Provide a video link (YouTube, Vimeo, Cloudinary, or direct MP4 URL). Students watch this side-by-side with your Notes.
            </p>
            <Input
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="e.g. https://www.youtube.com/watch?v=... or https://res.cloudinary.com/..."
            />
          </div>

          {/* Notes Section (Text / PDF / Image) */}
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <span className="text-sm font-bold text-foreground">Notes (Text / PDF / Image)</span>
              </div>
              <span className="text-xs text-muted-foreground">Appears alongside Video</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Add comprehensive notes in any format: Text (Rich formatted explanation), PDF (Document / Handout), or Image (Infographic / Diagrams).
            </p>

            {/* Note Format Tab Bar */}
            <div className="inline-flex w-full rounded-xl border border-border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => setActiveNoteTab("text")}
                className={cn(
                  "flex-1 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5",
                  activeNoteTab === "text"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Text Note</span>
                {bodyMarkdown.trim() ? (
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-green)]" />
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => setActiveNoteTab("pdf")}
                className={cn(
                  "flex-1 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5",
                  activeNoteTab === "pdf"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>PDF Note</span>
                {pdfUrl.trim() ? (
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-green)]" />
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => setActiveNoteTab("image")}
                className={cn(
                  "flex-1 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5",
                  activeNoteTab === "image"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Image Note</span>
                {noteImageUrl.trim() ? (
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-green)]" />
                ) : null}
              </button>
            </div>

            {/* Tab 1: Text Note (Rich Text Editor) */}
            {activeNoteTab === "text" && (
              <div className="space-y-1.5 pt-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Text Explanation / Formula Notes
                </span>
                <RichTextEditor
                  value={bodyMarkdown}
                  onChange={setBodyMarkdown}
                  placeholder="Write clear explanation, revision points, or key formulas for this concept…"
                  minHeight="220px"
                  uploadFolder="lessons"
                />
              </div>
            )}

            {/* Tab 2: PDF Note */}
            {activeNoteTab === "pdf" && (
              <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4 pt-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  PDF Notes Document / Sheet
                </span>
                <Input
                  value={pdfUrl}
                  onChange={(e) => setPdfUrl(e.target.value)}
                  placeholder="Paste direct PDF URL or click Upload below…"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-semibold hover:bg-muted transition">
                    <Upload className="h-4 w-4" />
                    {uploadingPdf ? "Uploading PDF…" : "Upload PDF file"}
                    <input
                      type="file"
                      className="hidden"
                      accept="application/pdf,.pdf"
                      disabled={busy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void onUploadPdf(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {pdfUrl ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-accent hover:bg-accent/10"
                      onClick={() => setPdfUrl("")}
                    >
                      <X className="mr-1 h-3.5 w-3.5" />
                      Remove PDF
                    </Button>
                  ) : null}
                </div>
                {pdfUrl ? (
                  <p className="truncate text-xs font-medium text-primary">
                    Attached PDF: {pdfUrl}
                  </p>
                ) : null}
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border/80 bg-card px-3 py-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={allowPdfNewTab}
                    onChange={(e) => setAllowPdfNewTab(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-primary"
                  />
                  <span>Allow students to use &ldquo;Open PDF in new tab&rdquo;</span>
                </label>
              </div>
            )}

            {/* Tab 3: Image Note */}
            {activeNoteTab === "image" && (
              <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4 pt-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Infographic / Diagram / Note Image
                </span>
                <Input
                  value={noteImageUrl}
                  onChange={(e) => setNoteImageUrl(e.target.value)}
                  placeholder="Paste image URL or click Upload below…"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-semibold hover:bg-muted transition">
                    <ImageIcon className="h-4 w-4" />
                    {uploadingImage ? "Uploading Image…" : "Upload Image"}
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      disabled={busy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void onUploadImage(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {noteImageUrl ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-accent hover:bg-accent/10"
                      onClick={() => setNoteImageUrl("")}
                    >
                      <X className="mr-1 h-3.5 w-3.5" />
                      Remove Image
                    </Button>
                  ) : null}
                </div>
                {noteImageUrl ? (
                  <div className="relative mt-2 max-w-sm rounded-xl border border-border bg-card p-2">
                    <img
                      src={noteImageUrl}
                      alt="Note preview"
                      className="max-h-48 rounded-lg object-contain"
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            Publish now (visible on student Key Concepts)
          </label>
        </div>
      </AdminModal>

      {courseId && linkedPrograms ? (
        <SelectExistingKeyConceptsModal
          open={selectExistingOpen}
          onClose={() => setSelectExistingOpen(false)}
          courseId={courseId}
          linkedPrograms={linkedPrograms}
          initialProgramId={effectiveProgramId}
          existingTitles={new Set(lessons.map((l) => l.title.trim().toLowerCase()))}
          onSuccess={(msg) => setNotice(msg)}
        />
      ) : null}
    </>
  );
}
