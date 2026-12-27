"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronRight, Search } from "lucide-react";
import type { CourseLinkedProgram } from "@/components/admin/key-concepts/admin-key-concepts-page";
import { AdminModal } from "@/components/admin/shared/admin-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useAddCourseQuestionbankItems,
  useAdminKeyConcepts,
  useAdminPastPapers,
  useAdminPracticeExams,
  useAdminQuestionbank,
  useAttachKeyConceptsToCourse,
  useAttachPastPapersToCourse,
  useAttachPracticeExamsToCourse,
} from "@/hooks";
import { richTextToPlain } from "@/lib/rich-text";
import type { ApiError } from "@/types";
import { cn } from "@/utils";

function ProgramPicker({
  linkedPrograms,
  value,
  onChange,
}: {
  linkedPrograms: CourseLinkedProgram[];
  value: string;
  onChange: (id: string) => void;
}) {
  if (linkedPrograms.length <= 1) return null;
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Subject Program
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
      >
        {linkedPrograms.map((p) => (
          <option key={p.id} value={p.id}>
            {p.subjectName} · {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SelectExistingKeyConceptsModal({
  open,
  onClose,
  courseId,
  linkedPrograms,
  initialProgramId,
  existingTitles,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  courseId: string;
  linkedPrograms: CourseLinkedProgram[];
  initialProgramId: string;
  existingTitles: Set<string>;
  onSuccess: (message: string) => void;
}) {
  const [programId, setProgramId] = useState(initialProgramId);
  const effectiveProgramId =
    linkedPrograms.some((p) => p.id === programId)
      ? programId
      : (initialProgramId || linkedPrograms[0]?.id || "");

  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useAdminKeyConcepts(
    open ? effectiveProgramId : undefined
  );
  const attach = useAttachKeyConceptsToCourse();

  const availableLessons = useMemo(() => {
    const all = data?.lessons ?? [];
    const q = search.trim().toLowerCase();
    return all
      .filter((l) => l.courseId !== courseId)
      .filter((l) => {
        if (!q) return true;
        return (
          l.title.toLowerCase().includes(q) ||
          (l.topic?.title ?? "").toLowerCase().includes(q)
        );
      });
  }, [data?.lessons, courseId, search]);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const l of availableLessons) next.add(l.id);
      return next;
    });
  };

  const handleClose = () => {
    if (attach.isPending) return;
    setSelectedIds(new Set());
    setSearch("");
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!effectiveProgramId || selectedIds.size === 0) return;
    setError(null);
    try {
      const res = await attach.mutateAsync({
        courseId,
        programId: effectiveProgramId,
        lessonIds: [...selectedIds],
      });
      setSelectedIds(new Set());
      setSearch("");
      onSuccess(`Added ${res.added} key concept lesson${res.added === 1 ? "" : "s"} to this course.`);
      onClose();
    } catch (err) {
      setError((err as ApiError)?.message || "Could not add selected lessons.");
    }
  };

  return (
    <AdminModal
      open={open}
      title="Select & Add Existing Key Concepts"
      description="Choose existing key concept lessons from your linked subject program to add to this course."
      onClose={handleClose}
      className="sm:max-w-2xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose} disabled={attach.isPending}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={selectedIds.size === 0 || attach.isPending}
          >
            {attach.isPending ? "Adding..." : `Add Selected (${selectedIds.size})`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ProgramPicker
          linkedPrograms={linkedPrograms}
          value={effectiveProgramId}
          onChange={(id) => {
            setProgramId(id);
            setSelectedIds(new Set());
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lessons by title or topic..."
              className="pl-9"
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={selectAllVisible} disabled={availableLessons.length === 0}>
            Select all
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} disabled={selectedIds.size === 0}>
            Clear
          </Button>
        </div>

        {error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading lessons...</p>
          ) : availableLessons.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No existing lessons found in this program.
            </p>
          ) : (
            availableLessons.map((lesson) => {
              const checked = selectedIds.has(lesson.id);
              const alreadyAdded = existingTitles.has(lesson.title.trim().toLowerCase());
              return (
                <label
                  key={lesson.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition",
                    checked
                      ? "border-primary bg-primary/5"
                      : "border-border bg-background hover:bg-muted/40"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(lesson.id)}
                    className="mt-1 h-4 w-4 rounded border-border accent-primary"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{lesson.title}</span>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        {lesson.contentType}
                      </span>
                      {alreadyAdded ? (
                        <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Already in course
                        </span>
                      ) : null}
                    </div>
                    {lesson.topic ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Topic {lesson.topic.number}: {richTextToPlain(lesson.topic.title)}
                      </p>
                    ) : null}
                  </div>
                </label>
              );
            })
          )}
        </div>
      </div>
    </AdminModal>
  );
}

export function SelectExistingPastPapersModal({
  open,
  onClose,
  courseId,
  linkedPrograms,
  initialProgramId,
  existingTitles,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  courseId: string;
  linkedPrograms: CourseLinkedProgram[];
  initialProgramId: string;
  existingTitles: Set<string>;
  onSuccess: (message: string) => void;
}) {
  const [programId, setProgramId] = useState(initialProgramId);
  const effectiveProgramId =
    linkedPrograms.some((p) => p.id === programId)
      ? programId
      : (initialProgramId || linkedPrograms[0]?.id || "");

  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useAdminPastPapers(
    open ? effectiveProgramId : undefined
  );
  const attach = useAttachPastPapersToCourse();

  const availablePapers = useMemo(() => {
    const all = data?.papers ?? [];
    const q = search.trim().toLowerCase();
    return all
      .filter((p) => p.courseId !== courseId)
      .filter((p) => {
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.paperCode.toLowerCase().includes(q) ||
          p.session.toLowerCase().includes(q) ||
          String(p.year).includes(q)
        );
      });
  }, [data?.papers, courseId, search]);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const p of availablePapers) next.add(p.id);
      return next;
    });
  };

  const handleClose = () => {
    if (attach.isPending) return;
    setSelectedIds(new Set());
    setSearch("");
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!effectiveProgramId || selectedIds.size === 0) return;
    setError(null);
    try {
      const res = await attach.mutateAsync({
        courseId,
        programId: effectiveProgramId,
        paperIds: [...selectedIds],
      });
      setSelectedIds(new Set());
      setSearch("");
      onSuccess(`Added ${res.added} past paper${res.added === 1 ? "" : "s"} to this course.`);
      onClose();
    } catch (err) {
      setError((err as ApiError)?.message || "Could not add selected past papers.");
    }
  };

  return (
    <AdminModal
      open={open}
      title="Select & Add Existing Past Papers"
      description="Choose existing past papers from your linked subject program to add to this course."
      onClose={handleClose}
      className="sm:max-w-2xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose} disabled={attach.isPending}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={selectedIds.size === 0 || attach.isPending}
          >
            {attach.isPending ? "Adding..." : `Add Selected (${selectedIds.size})`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ProgramPicker
          linkedPrograms={linkedPrograms}
          value={effectiveProgramId}
          onChange={(id) => {
            setProgramId(id);
            setSelectedIds(new Set());
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search past papers by title, year, session, code..."
              className="pl-9"
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={selectAllVisible} disabled={availablePapers.length === 0}>
            Select all
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} disabled={selectedIds.size === 0}>
            Clear
          </Button>
        </div>

        {error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading past papers...</p>
          ) : availablePapers.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No existing past papers found in this program.
            </p>
          ) : (
            availablePapers.map((paper) => {
              const checked = selectedIds.has(paper.id);
              const alreadyAdded = existingTitles.has(paper.title.trim().toLowerCase());
              return (
                <label
                  key={paper.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition",
                    checked
                      ? "border-primary bg-primary/5"
                      : "border-border bg-background hover:bg-muted/40"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(paper.id)}
                    className="mt-1 h-4 w-4 rounded border-border accent-primary"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{paper.title}</span>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        {paper.sourceType === "PDF" ? "Written" : "MCQ"}
                      </span>
                      {alreadyAdded ? (
                        <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Already in course
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {paper.year} · {paper.session} · {paper.paperCode} · {paper.totalQuestions} questions · {paper.durationMin} min
                    </p>
                  </div>
                </label>
              );
            })
          )}
        </div>
      </div>
    </AdminModal>
  );
}

export function SelectExistingPracticeExamsModal({
  open,
  onClose,
  courseId,
  linkedPrograms,
  initialProgramId,
  existingTitles,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  courseId: string;
  linkedPrograms: CourseLinkedProgram[];
  initialProgramId: string;
  existingTitles: Set<string>;
  onSuccess: (message: string) => void;
}) {
  const [programId, setProgramId] = useState(initialProgramId);
  const effectiveProgramId =
    linkedPrograms.some((p) => p.id === programId)
      ? programId
      : (initialProgramId || linkedPrograms[0]?.id || "");

  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useAdminPracticeExams(
    open ? effectiveProgramId : undefined
  );
  const attach = useAttachPracticeExamsToCourse();

  const availableTemplates = useMemo(() => {
    const all = data?.templates ?? [];
    const q = search.trim().toLowerCase();
    return all
      .filter((t) => t.courseId !== courseId)
      .filter((t) => {
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          (t.chapterName ?? "").toLowerCase().includes(q) ||
          (t.topicName ?? "").toLowerCase().includes(q) ||
          t.type.toLowerCase().includes(q)
        );
      });
  }, [data?.templates, courseId, search]);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const t of availableTemplates) next.add(t.id);
      return next;
    });
  };

  const handleClose = () => {
    if (attach.isPending) return;
    setSelectedIds(new Set());
    setSearch("");
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!effectiveProgramId || selectedIds.size === 0) return;
    setError(null);
    try {
      const res = await attach.mutateAsync({
        courseId,
        programId: effectiveProgramId,
        templateIds: [...selectedIds],
      });
      setSelectedIds(new Set());
      setSearch("");
      onSuccess(`Added ${res.added} practice exam${res.added === 1 ? "" : "s"} to this course.`);
      onClose();
    } catch (err) {
      setError((err as ApiError)?.message || "Could not add selected practice exams.");
    }
  };

  return (
    <AdminModal
      open={open}
      title="Select & Add Existing Practice Exams"
      description="Choose existing practice exams from your linked subject program to add to this course."
      onClose={handleClose}
      className="sm:max-w-2xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose} disabled={attach.isPending}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={selectedIds.size === 0 || attach.isPending}
          >
            {attach.isPending ? "Adding..." : `Add Selected (${selectedIds.size})`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ProgramPicker
          linkedPrograms={linkedPrograms}
          value={effectiveProgramId}
          onChange={(id) => {
            setProgramId(id);
            setSelectedIds(new Set());
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search practice exams by title, chapter, topic..."
              className="pl-9"
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={selectAllVisible} disabled={availableTemplates.length === 0}>
            Select all
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} disabled={selectedIds.size === 0}>
            Clear
          </Button>
        </div>

        {error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading practice exams...</p>
          ) : availableTemplates.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No existing practice exams found in this program.
            </p>
          ) : (
            availableTemplates.map((t) => {
              const checked = selectedIds.has(t.id);
              const alreadyAdded = existingTitles.has(t.title.trim().toLowerCase());
              return (
                <label
                  key={t.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition",
                    checked
                      ? "border-primary bg-primary/5"
                      : "border-border bg-background hover:bg-muted/40"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(t.id)}
                    className="mt-1 h-4 w-4 rounded border-border accent-primary"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{t.title}</span>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        {t.mode} · {t.type.replace("_", " ")}
                      </span>
                      {alreadyAdded ? (
                        <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Already in course
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[t.chapterName, t.topicName, `${t.totalQuestions} questions`, `${t.durationMin} min`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </label>
              );
            })
          )}
        </div>
      </div>
    </AdminModal>
  );
}

export function SelectExistingQuestionbankModal({
  open,
  onClose,
  courseId,
  linkedPrograms,
  initialProgramId,
  alreadyInCourseIds,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  courseId: string;
  linkedPrograms: CourseLinkedProgram[];
  initialProgramId: string;
  alreadyInCourseIds: Set<string>;
  onSuccess: (message: string) => void;
}) {
  const [programId, setProgramId] = useState(initialProgramId);
  const effectiveProgramId =
    linkedPrograms.some((p) => p.id === programId)
      ? programId
      : (initialProgramId || linkedPrograms[0]?.id || "");

  const [search, setSearch] = useState("");
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [expandedSubtopics, setExpandedSubtopics] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const { data: topics = [], isLoading } = useAdminQuestionbank(
    open ? effectiveProgramId : undefined
  );
  const addItems = useAddCourseQuestionbankItems(courseId);

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return topics;
    return topics
      .map((topic) => {
        const topicMatch = richTextToPlain(topic.title).toLowerCase().includes(q);
        const matchingSubtopics = (topic.subtopics ?? [])
          .map((sub) => {
            const subMatch = richTextToPlain(sub.title).toLowerCase().includes(q);
            const matchingQuestions = (sub.questions ?? []).filter((qn) =>
              richTextToPlain(qn.prompt).toLowerCase().includes(q)
            );
            if (topicMatch || subMatch) return sub;
            if (matchingQuestions.length > 0) {
              return { ...sub, questions: matchingQuestions };
            }
            return null;
          })
          .filter((s): s is NonNullable<typeof s> => Boolean(s));
        if (topicMatch || matchingSubtopics.length > 0) {
          return { ...topic, subtopics: matchingSubtopics };
        }
        return null;
      })
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [topics, search]);

  const toggleQuestion = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSubtopic = (questionIds: string[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allSelected = questionIds.length > 0 && questionIds.every((id) => next.has(id));
      for (const id of questionIds) {
        if (allSelected) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };

  const handleClose = () => {
    if (addItems.isPending) return;
    setSelectedIds(new Set());
    setSearch("");
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (selectedIds.size === 0) return;
    setError(null);
    try {
      const res = await addItems.mutateAsync([...selectedIds]);
      setSelectedIds(new Set());
      setSearch("");
      onSuccess(`Added ${res.added} question${res.added === 1 ? "" : "s"} to this course Question Bank.`);
      onClose();
    } catch (err) {
      setError((err as ApiError)?.message || "Could not add selected questions.");
    }
  };

  return (
    <AdminModal
      open={open}
      title="Select & Add Existing Questionbank Questions"
      description="Select entire study sets or individual questions from your linked subject program to add to this course."
      onClose={handleClose}
      className="sm:max-w-3xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose} disabled={addItems.isPending}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={selectedIds.size === 0 || addItems.isPending}
          >
            {addItems.isPending ? "Adding..." : `Add Selected (${selectedIds.size})`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ProgramPicker
          linkedPrograms={linkedPrograms}
          value={effectiveProgramId}
          onChange={(id) => {
            setProgramId(id);
            setSelectedIds(new Set());
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topics, study sets, or questions..."
              className="pl-9"
            />
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} disabled={selectedIds.size === 0}>
            Clear ({selectedIds.size})
          </Button>
        </div>

        {error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        <div className="max-h-[400px] space-y-2 overflow-y-auto pr-1">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading questionbank...</p>
          ) : filteredTopics.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No topics or questions found in this program.
            </p>
          ) : (
            filteredTopics.map((topic) => {
              const isTopicOpen = expandedTopics.has(topic.id) || Boolean(search.trim());
              const topicQuestionIds = (topic.subtopics ?? []).flatMap((s) =>
                (s.questions ?? []).map((q) => q.id)
              );
              const topicAllChecked =
                topicQuestionIds.length > 0 &&
                topicQuestionIds.every((id) => selectedIds.has(id));

              return (
                <div key={topic.id} className="rounded-xl border border-border bg-background">
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedTopics((prev) => {
                          const next = new Set(prev);
                          if (next.has(topic.id)) next.delete(topic.id);
                          else next.add(topic.id);
                          return next;
                        })
                      }
                      className="rounded p-0.5 text-muted-foreground hover:bg-muted"
                    >
                      {isTopicOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                    <input
                      type="checkbox"
                      checked={topicAllChecked}
                      disabled={topicQuestionIds.length === 0}
                      onChange={() => toggleSubtopic(topicQuestionIds)}
                      className="h-4 w-4 rounded border-border accent-primary"
                    />
                    <span className="flex-1 text-sm font-bold text-foreground">
                      Topic {topic.number}: {richTextToPlain(topic.title)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {topicQuestionIds.length} Qs
                    </span>
                  </div>

                  {isTopicOpen ? (
                    <div className="space-y-1.5 border-t border-border/60 px-3 py-2 pl-7">
                      {(topic.subtopics ?? []).map((sub) => {
                        const subQIds = (sub.questions ?? []).map((q) => q.id);
                        const subAllChecked =
                          subQIds.length > 0 && subQIds.every((id) => selectedIds.has(id));
                        const isSubOpen = expandedSubtopics.has(sub.id) || Boolean(search.trim());

                        return (
                          <div key={sub.id} className="rounded-lg border border-border/70 bg-card">
                            <div className="flex items-center gap-2 px-2.5 py-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSubtopics((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(sub.id)) next.delete(sub.id);
                                    else next.add(sub.id);
                                    return next;
                                  })
                                }
                                className="rounded p-0.5 text-muted-foreground hover:bg-muted"
                              >
                                {isSubOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <input
                                type="checkbox"
                                checked={subAllChecked}
                                disabled={subQIds.length === 0}
                                onChange={() => toggleSubtopic(subQIds)}
                                className="h-4 w-4 rounded border-border accent-primary"
                              />
                              <span className="flex-1 text-xs font-semibold text-foreground">
                                {richTextToPlain(sub.title)}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                {subQIds.length} questions
                              </span>
                            </div>

                            {isSubOpen && (sub.questions ?? []).length > 0 ? (
                              <div className="space-y-1 border-t border-border/50 px-2.5 py-2 pl-7">
                                {(sub.questions ?? []).map((qn) => {
                                  const checked = selectedIds.has(qn.id);
                                  const inCourse = alreadyInCourseIds.has(qn.id);
                                  return (
                                    <label
                                      key={qn.id}
                                      className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1 text-xs hover:bg-muted/50"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleQuestion(qn.id)}
                                        className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-primary"
                                      />
                                      <span className="min-w-0 flex-1 text-foreground">
                                        <span className="font-semibold">Q{qn.number}.</span>{" "}
                                        {richTextToPlain(qn.prompt).slice(0, 140)}
                                      </span>
                                      {inCourse ? (
                                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                          <Check className="h-2.5 w-2.5" />
                                          In course
                                        </span>
                                      ) : null}
                                    </label>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>
    </AdminModal>
  );
}
