"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  MinusCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { AdminIconAction } from "@/components/admin/shared/admin-icon-action";
import { AdminAddUserButton } from "@/components/admin/shared/admin-add-user-modal";
import { AdminModal } from "@/components/admin/shared/admin-modal";
import { type CourseLinkedProgram } from "@/components/admin/key-concepts/admin-key-concepts-page";
import { SelectExistingPracticeExamsModal } from "@/components/admin/courses/course-resource-picker-modals";
import { QbPdfImportModal } from "@/components/admin/questionbank/qb-pdf-import-modal";
import { QbQuestionFormModal } from "@/components/admin/questionbank/qb-question-form-modal";
import {
  resolvePaperConfig,
  resolvePaperTabs,
} from "@/components/admin/questionbank/qb-admin-shared";
import { PageHeader, PageLoader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/constants";
import {
  useAdminPracticeExams,
  useAdminQuestionbank,
  useAdminSubjectsTree,
  useCourseUsedQuestions,
  useCreatePracticeExamTemplate,
  useDeletePracticeExamTemplate,
  useDeleteQbQuestion,
  useRenamePracticeExamGroup,
  useUpdatePracticeExamTemplate,
} from "@/hooks";
import { normalizeAccessBadge, tierLabel } from "@/lib/access-tier";
import { richTextToPlain } from "@/lib/rich-text";
import { slugify } from "@/lib/slugify";
import { uploadService } from "@/services/upload.service";
import type { ApiError } from "@/types";
import {
  PRACTICE_EXAM_CATEGORIES,
  practiceExamTypeLabel,
  type PracticeExamMode,
  type PracticeExamTemplate,
  type PracticeExamType,
  type PracticeExamWrittenStyle,
} from "@/types/practice-exam.types";
import type { QbAccessBadge, QbPaper, QbPaperConfig, QbQuestion } from "@/types/qb.types";
import { cn } from "@/utils";
import { downloadQuestionPaperPdf } from "@/utils/qb-pdf-export";
import Link from "next/link";

const EXAM_MODES: PracticeExamMode[] = ["MCQ", "WRITTEN"];
const WRITTEN_STYLES: PracticeExamWrittenStyle[] = ["PER_QUESTION", "PACK"];
const TIERS: QbAccessBadge[] = ["FREE", "GOLD"];

type ListModeFilter = "ALL" | PracticeExamMode;
type ListStatusFilter = "ALL" | "PUBLISHED" | "DRAFT";
type QuestionPickerTab = "selected" | "available";

type PickerQuestionRow = {
  id: string;
  number: number;
  prompt: string;
  body?: string | null;
  diagramUrl?: string | null;
  difficulty: string;
  paper: string;
  questionType: string;
  marks: number;
  options: string[];
  correctAnswer?: string;
  markScheme?: string | null;
  videoUrl?: string | null;
  notes?: string | null;
  topicTitle: string;
  subtopicTitle: string;
  subtopicId: string;
  paperConfig: QbPaperConfig;
  paperTabs: QbPaper[];
  raw: QbQuestion;
};

function toPickerRow(
  q: QbQuestion & {
    subtopic?: {
      id?: string;
      title?: string;
      paperCount?: number;
      paperConfig?: QbPaperConfig | null;
      topic?: { id?: string; title?: string };
    };
  },
  defaultSubtopicId?: string
): PickerQuestionRow {
  const sub = q.subtopic;
  return {
    id: q.id,
    number: q.number ?? 1,
    prompt: q.prompt ?? "",
    body: q.body,
    diagramUrl: q.diagramUrl,
    difficulty: String(q.difficulty ?? "MEDIUM"),
    paper: String(q.paper ?? "PAPER_1"),
    questionType: String(q.questionType ?? "MULTIPLE_CHOICE"),
    marks: q.marks ?? 1,
    options: q.options ?? [],
    correctAnswer: q.correctAnswer,
    markScheme: q.markScheme,
    videoUrl: q.videoUrl,
    notes: q.notes,
    topicTitle: sub?.topic?.title ? richTextToPlain(sub.topic.title) || sub.topic.title : "Topic",
    subtopicTitle: sub?.title ? richTextToPlain(sub.title) || sub.title : "Subtopic",
    subtopicId: q.subtopicId || defaultSubtopicId || "",
    paperConfig: resolvePaperConfig(sub?.paperCount, sub?.paperConfig),
    paperTabs: resolvePaperTabs(sub?.paperCount, []),
    raw: q,
  };
}

function modeLabel(mode: PracticeExamMode | string | undefined) {
  return mode === "WRITTEN" ? "Written" : "MCQ";
}

function writtenStyleLabel(style: PracticeExamWrittenStyle | string | null | undefined) {
  return style === "PER_QUESTION" ? "Per question (1Q or many)" : "Full paper pack";
}

function allowedQuestionTypes(mode: PracticeExamMode): string[] {
  return mode === "WRITTEN" ? ["SHORT_ANSWER", "DATA_BASED"] : ["MULTIPLE_CHOICE"];
}

function scopeLabel(
  item: PracticeExamTemplate,
  qbTopics: Array<{
    id: string;
    title: string;
    subtopics: Array<{ id: string; title: string }>;
  }>
) {
  const rules = item.blueprint ?? [];
  if (!rules.length) return "Any topic";
  const selectedIds = rules.flatMap((r) => r.questionIds ?? []);
  if (selectedIds.length > 0) return `${selectedIds.length} selected questions`;
  const topicIds = [...new Set(rules.map((r) => r.topicId).filter(Boolean))];
  const subIds = [...new Set(rules.map((r) => r.subtopicId).filter(Boolean))];
  if (subIds.length === 1) {
    for (const t of qbTopics) {
      const sub = t.subtopics.find((s) => s.id === subIds[0]);
      if (sub) return sub.title;
    }
  }
  if (topicIds.length === 1) {
    return qbTopics.find((t) => t.id === topicIds[0])?.title ?? "Topic";
  }
  if (topicIds.length > 1) return "Mixed topics";
  return "Any topic";
}

function findProgramPath(
  tree: Array<{
    id: string;
    subjects: Array<{ id: string; programs: Array<{ id: string }> }>;
  }>,
  programId: string
): { categoryId: string; subjectId: string; programId: string } | null {
  for (const category of tree) {
    for (const subject of category.subjects) {
      if (subject.programs.some((p) => p.id === programId)) {
        return { categoryId: category.id, subjectId: subject.id, programId };
      }
    }
  }
  return null;
}

type AdminPracticeExamsPageProps = {
  courseId?: string;
  linkedPrograms?: CourseLinkedProgram[];
  embedded?: boolean;
};

export function AdminPracticeExamsPage({
  courseId,
  linkedPrograms,
  embedded = false,
}: AdminPracticeExamsPageProps = {}) {
  const { data: subjectsTree = [] } = useAdminSubjectsTree();
  const [categoryId, setCategoryId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [programId, setProgramId] = useState("");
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
    : programId || programs[0]?.id || "";
  const selectedProgram = useLinkedOnly
    ? linkedPrograms?.find((p) => p.id === effectiveProgramId)
    : programs.find((p) => p.id === effectiveProgramId) ?? programs[0];

  const { data, isLoading, error, refetch, isFetching } = useAdminPracticeExams(
    effectiveProgramId || undefined,
    courseId
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [selectExistingOpen, setSelectExistingOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [draftExamId, setDraftExamId] = useState<string>(() => crypto.randomUUID());
  const activeExamId = editId || draftExamId;
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PracticeExamTemplate | null>(null);
  const [questionToDelete, setQuestionToDelete] = useState<PickerQuestionRow | null>(null);

  const [modalCategoryId, setModalCategoryId] = useState("");
  const [modalSubjectId, setModalSubjectId] = useState("");
  const [modalProgramId, setModalProgramId] = useState("");

  const modalSubjects = useMemo(() => {
    const catId = modalCategoryId || subjectsTree[0]?.id || "";
    return subjectsTree.find((c) => c.id === catId)?.subjects ?? [];
  }, [subjectsTree, modalCategoryId]);
  const modalPrograms = useMemo(() => {
    const subId = modalSubjectId || modalSubjects[0]?.id || "";
    return modalSubjects.find((s) => s.id === subId)?.programs ?? [];
  }, [modalSubjects, modalSubjectId]);
  const effectiveModalProgramId = useLinkedOnly
    ? modalProgramId || effectiveProgramId || ""
    : modalProgramId || modalPrograms[0]?.id || effectiveProgramId || "";
  const scopeLocked = Boolean(editId);

  const qbProgramId = modalOpen ? effectiveModalProgramId : effectiveProgramId;
  const { data: qbTopics = [], refetch: refetchQbTopics } = useAdminQuestionbank(
    qbProgramId || undefined,
    modalOpen ? activeExamId : undefined
  );
  const deleteQbQuestion = useDeleteQbQuestion();
  const { data: usedQuestionsData } = useCourseUsedQuestions(
    courseId ?? "",
    editId ?? undefined
  );
  const usedQuestionIds = useMemo(
    () => new Set(usedQuestionsData?.questionIds ?? []),
    [usedQuestionsData]
  );
  const createTemplate = useCreatePracticeExamTemplate();
  const updateTemplate = useUpdatePracticeExamTemplate();
  const deleteTemplate = useDeletePracticeExamTemplate();
  const renameGroup = useRenamePracticeExamGroup();

  const templates = useMemo(() => data?.templates ?? [], [data?.templates]);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | PracticeExamType>("ALL");
  const [modeFilter, setModeFilter] = useState<ListModeFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<ListStatusFilter>("ALL");

  const [title, setTitle] = useState("");
  const [chapterName, setChapterName] = useState("");
  const [topicName, setTopicName] = useState("");
  const [description, setDescription] = useState("");
  const [examType, setExamType] = useState<PracticeExamType>("TOPIC_QUIZ");
  const [mode, setMode] = useState<PracticeExamMode>("MCQ");
  const [writtenStyle, setWrittenStyle] = useState<PracticeExamWrittenStyle>("PACK");
  const [durationMin, setDurationMin] = useState("30");
  const [questionPdfUrl, setQuestionPdfUrl] = useState("");
  const [pdfUploading, setPdfUploading] = useState(false);
  const questionPdfInputRef = useRef<HTMLInputElement>(null);
  const [topicId, setTopicId] = useState("");
  const [subtopicId, setSubtopicId] = useState("");
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [pickerTab, setPickerTab] = useState<QuestionPickerTab>("available");
  const [newQuestionOpen, setNewQuestionOpen] = useState(false);
  const [editingQuestionRow, setEditingQuestionRow] = useState<PickerQuestionRow | null>(null);
  const [pdfImportOpen, setPdfImportOpen] = useState(false);
  const [newQuestionSubtopicId, setNewQuestionSubtopicId] = useState("");
  const [accessTier, setAccessTier] = useState<QbAccessBadge>("FREE");
  const [isPublished, setIsPublished] = useState(true);
  const [editSlug, setEditSlug] = useState("");
  const [expandedExamIds, setExpandedExamIds] = useState<Set<string>>(new Set());
  const [dropdownActionExam, setDropdownActionExam] = useState<PracticeExamTemplate | null>(null);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameType, setRenameType] = useState<PracticeExamType>("TOPIC_QUIZ");
  const [renameOldChapter, setRenameOldChapter] = useState("");
  const [renameNewChapter, setRenameNewChapter] = useState("");
  const [renameOldTopic, setRenameOldTopic] = useState("");
  const [renameNewTopic, setRenameNewTopic] = useState("");

  const toggleExpandExam = (id: string) => {
    setExpandedExamIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRemoveQuestionFromExam = async (
    exam: PracticeExamTemplate,
    questionId: string
  ) => {
    const currentBlueprint = exam.blueprint?.length
      ? exam.blueprint
      : [{ count: 0, questionIds: [] }];
    const updatedBlueprint = currentBlueprint.map((rule) => {
      const nextIds = (rule.questionIds ?? []).filter((id) => id !== questionId);
      return {
        ...rule,
        questionIds: nextIds,
        count: nextIds.length,
      };
    });
    const total = [...new Set(updatedBlueprint.flatMap((r) => r.questionIds ?? []))].length;
    try {
      await updateTemplate.mutateAsync({
        id: exam.id,
        payload: {
          blueprint: updatedBlueprint,
          totalQuestions: total,
        },
      });
      void refetch();
    } catch (err) {
      console.error(err);
      setActionError((err as ApiError)?.message || "Failed to remove question from exam");
    }
  };

  const busy =
    createTemplate.isPending || updateTemplate.isPending || deleteTemplate.isPending;

  const selectedTopic = qbTopics.find((t) => t.id === topicId);
  const subtopicOptions = useMemo(() => {
    if (topicId && selectedTopic) {
      return selectedTopic.subtopics.map((s) => ({
        id: s.id,
        label: s.title,
      }));
    }
    return qbTopics.flatMap((t) =>
      t.subtopics.map((s) => ({
        id: s.id,
        label: `${t.title} · ${s.title}`,
      }))
    );
  }, [qbTopics, topicId, selectedTopic]);

  const syncModalScope = (programIdValue: string) => {
    const path = findProgramPath(subjectsTree, programIdValue);
    if (path) {
      setModalCategoryId(path.categoryId);
      setModalSubjectId(path.subjectId);
      setModalProgramId(path.programId);
      return;
    }
    setModalCategoryId(effectiveCategoryId);
    setModalSubjectId(effectiveSubjectId);
    setModalProgramId(programIdValue || effectiveProgramId);
  };

  const clearQuestionScope = () => {
    setTopicId("");
    setSubtopicId("");
    setSelectedQuestionIds([]);
  };

  const allModeQuestions = useMemo(() => {
    const types = allowedQuestionTypes(mode);
    const rows: PickerQuestionRow[] = [];
    const selectedSet = new Set(selectedQuestionIds);
    for (const topic of qbTopics) {
      for (const sub of topic.subtopics) {
        const subPaperConfig = resolvePaperConfig(sub.paperCount, sub.paperConfig);
        const subPaperTabs = resolvePaperTabs(sub.paperCount, sub.questions);
        for (const q of sub.questions ?? []) {
          if (!q.isActive && !selectedSet.has(q.id)) continue;
          if (!types.includes(String(q.questionType))) continue;
          rows.push({
            id: q.id,
            number: q.number,
            prompt: q.prompt,
            body: q.body,
            diagramUrl: q.diagramUrl,
            difficulty: String(q.difficulty),
            paper: String(q.paper),
            questionType: String(q.questionType),
            marks: q.marks ?? 1,
            options: q.options ?? [],
            correctAnswer: q.correctAnswer,
            markScheme: q.markScheme,
            videoUrl: q.videoUrl,
            notes: q.notes,
            topicTitle: topic.title,
            subtopicTitle: sub.title,
            subtopicId: sub.id,
            paperConfig: subPaperConfig,
            paperTabs: subPaperTabs,
            raw: q,
          });
        }
      }
    }
    return rows;
  }, [qbTopics, mode, selectedQuestionIds]);

  const filteredAvailableQuestions = useMemo(() => {
    const selected = new Set(selectedQuestionIds);
    const topics = topicId ? qbTopics.filter((t) => t.id === topicId) : qbTopics;
    const allowedIds = new Set<string>();
    for (const topic of topics) {
      for (const sub of topic.subtopics) {
        if (subtopicId && sub.id !== subtopicId) continue;
        for (const q of sub.questions ?? []) {
          if (q.practiceExamId) continue;
          if (!selected.has(q.id) && !usedQuestionIds.has(q.id)) allowedIds.add(q.id);
        }
      }
    }
    return allModeQuestions.filter((q) => allowedIds.has(q.id));
  }, [allModeQuestions, selectedQuestionIds, qbTopics, topicId, subtopicId, usedQuestionIds]);

  const selectedQuestions = useMemo(() => {
    const byId = new Map(allModeQuestions.map((q) => [q.id, q]));
    return selectedQuestionIds
      .map((id) => byId.get(id))
      .filter((q): q is PickerQuestionRow => Boolean(q));
  }, [allModeQuestions, selectedQuestionIds]);

  const totalQuestions = selectedQuestionIds.length;

  // Exams skip questions from hidden study sets, so new questions only go into active ones.
  const newQuestionStudySets = useMemo(
    () =>
      qbTopics
        .flatMap((t) =>
          (t.subtopics ?? []).map((s) => ({
            id: s.id,
            topicId: t.id,
            label: `${richTextToPlain(t.title) || t.title} · ${richTextToPlain(s.title) || s.title}${
              !t.isActive || !s.isActive ? " (Draft)" : ""
            }`,
            paperConfig: resolvePaperConfig(s.paperCount, s.paperConfig),
            paperTabs: resolvePaperTabs(s.paperCount, s.questions),
          }))
        ),
    [qbTopics]
  );

  const effectiveNewQuestionSubtopicId =
    newQuestionStudySets.find((s) => s.id === newQuestionSubtopicId)?.id ??
    newQuestionStudySets.find((s) => s.id === subtopicId)?.id ??
    (topicId ? newQuestionStudySets.find((s) => s.topicId === topicId)?.id : undefined) ??
    newQuestionStudySets[0]?.id ??
    "";

  const newQuestionStudySet = useMemo(() => {
    return newQuestionStudySets.find((s) => s.id === effectiveNewQuestionSubtopicId);
  }, [newQuestionStudySets, effectiveNewQuestionSubtopicId]);

  useEffect(() => {
    if (
      effectiveNewQuestionSubtopicId &&
      newQuestionSubtopicId !== effectiveNewQuestionSubtopicId
    ) {
      setNewQuestionSubtopicId(effectiveNewQuestionSubtopicId);
    }
  }, [effectiveNewQuestionSubtopicId, newQuestionSubtopicId]);

  useEffect(() => {
    if (!modalOpen) {
      setNewQuestionOpen(false);
      setEditingQuestionRow(null);
      setPdfImportOpen(false);
    }
  }, [modalOpen]);

  const openNewQuestion = () => {
    if (effectiveNewQuestionSubtopicId) {
      setNewQuestionSubtopicId(effectiveNewQuestionSubtopicId);
    }
    setNewQuestionOpen(true);
  };

  const openPdfImport = () => {
    if (effectiveNewQuestionSubtopicId) {
      setNewQuestionSubtopicId(effectiveNewQuestionSubtopicId);
    }
    setPdfImportOpen(true);
  };

  const addQuestion = (id: string) => {
    setSelectedQuestionIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const removeQuestion = (id: string) => {
    setSelectedQuestionIds((prev) => prev.filter((qid) => qid !== id));
  };

  const addAllAvailable = () => {
    setSelectedQuestionIds((prev) => {
      const next = [...prev];
      const seen = new Set(prev);
      for (const q of filteredAvailableQuestions) {
        if (seen.has(q.id)) continue;
        seen.add(q.id);
        next.push(q.id);
      }
      return next;
    });
  };

  const clearAllSelected = () => {
    setSelectedQuestionIds([]);
    setPickerTab("available");
  };

  const generateSelectedWrittenPaper = () => {
    if (mode !== "WRITTEN" || selectedQuestions.length === 0) return;
    const programLabel =
      modalPrograms.find((p) => p.id === modalProgramId)?.name ??
      selectedProgram?.name ??
      "Program";
    downloadQuestionPaperPdf({
      title: title.trim() || "Written practice exam",
      subtitle: `${programLabel} · ${selectedQuestions.length} selected question${
        selectedQuestions.length === 1 ? "" : "s"
      } · admin preview`,
      includeAnswerSpace: false,
      oneQuestionPerPage: true,
      questions: selectedQuestions.map((q) => ({
        id: q.id,
        paper: null,
        prompt: q.prompt,
        body: q.body,
        diagramUrl: q.diagramUrl,
        difficulty: q.difficulty,
      })),
    });
  };

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((item) => {
      if (modeFilter !== "ALL" && (item.mode ?? "MCQ") !== modeFilter) return false;
      if (typeFilter !== "ALL" && (item.type || "TOPIC_QUIZ") !== typeFilter) return false;
      if (statusFilter === "PUBLISHED" && !item.isPublished) return false;
      if (statusFilter === "DRAFT" && item.isPublished) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [templates, search, modeFilter, typeFilter, statusFilter]);

  const stats = useMemo(() => {
    const base = {
      total: templates.length,
      published: 0,
      draft: 0,
      mcq: 0,
      written: 0,
      topical: 0,
      chapter: 0,
      mock: 0,
    };
    for (const t of templates) {
      if (t.isPublished) base.published += 1;
      else base.draft += 1;
      if (t.mode === "WRITTEN") base.written += 1;
      else base.mcq += 1;
      if (t.type === "MOCK") base.mock += 1;
      else if (t.type === "LADDER") base.chapter += 1;
      else base.topical += 1;
    }
    return base;
  }, [templates]);

  useEffect(() => {
    if (!modalOpen || editId) return;
    if (!title.trim()) return;
    setEditSlug(slugify(title));
  }, [title, modalOpen, editId]);

  const loadScopeFromBlueprint = (item: PracticeExamTemplate) => {
    const rules = item.blueprint?.length
      ? item.blueprint
      : [{ count: item.totalQuestions || 10 }];

    const ids = [
      ...new Set(rules.flatMap((r) => r.questionIds ?? []).filter(Boolean)),
    ] as string[];
    setSelectedQuestionIds(ids);

    const topicIds = [...new Set(rules.map((r) => r.topicId).filter(Boolean))] as string[];
    const subIds = [...new Set(rules.map((r) => r.subtopicId).filter(Boolean))] as string[];
    setTopicId(topicIds.length === 1 ? topicIds[0] : "");
    setSubtopicId(subIds.length === 1 ? subIds[0] : "");
  };

  const resetForm = (preset?: { mode?: PracticeExamMode; type?: PracticeExamType }) => {
    setEditId(null);
    setTitle("");
    setChapterName("");
    setTopicName("");
    setDescription("");
    setEditSlug("");
    setExamType(preset?.type ?? "TOPIC_QUIZ");
    setMode(preset?.mode ?? "MCQ");
    setWrittenStyle("PACK");
    setDurationMin(preset?.mode === "WRITTEN" ? "40" : "30");
    setQuestionPdfUrl("");
    setTopicId("");
    setSubtopicId("");
    setSelectedQuestionIds([]);
    setPickerTab("available");
    setAccessTier("FREE");
    setIsPublished(true);
    setActionError(null);
    syncModalScope(effectiveProgramId);
  };

  const openCreate = (preset?: { mode?: PracticeExamMode; type?: PracticeExamType }) => {
    resetForm(preset);
    setDraftExamId(crypto.randomUUID());
    setModalOpen(true);
  };

  const openEdit = (item: PracticeExamTemplate) => {
    setEditId(item.id);
    setDraftExamId(item.id);
    setTitle(item.title);
    setChapterName(item.chapterName ?? "");
    setTopicName(item.topicName ?? "");
    setDescription(item.description ?? "");
    setEditSlug(item.slug);
    setExamType(item.type ?? "TOPIC_QUIZ");
    setMode(item.mode === "WRITTEN" ? "WRITTEN" : "MCQ");
    setWrittenStyle(item.writtenStyle === "PER_QUESTION" ? "PER_QUESTION" : "PACK");
    setDurationMin(String(item.durationMin));
    setQuestionPdfUrl(item.questionPdfUrl ?? "");
    setAccessTier(normalizeAccessBadge(item.accessTier));
    setIsPublished(item.isPublished);
    syncModalScope(item.programId || effectiveProgramId);
    loadScopeFromBlueprint(item);
    const ids = [
      ...new Set(
        (item.blueprint ?? []).flatMap((r) => r.questionIds ?? []).filter(Boolean)
      ),
    ];
    setPickerTab(ids.length > 0 ? "selected" : "available");
    setActionError(null);
    setModalOpen(true);
  };

  const openDuplicate = (item: PracticeExamTemplate) => {
    setEditId(null);
    setDraftExamId(crypto.randomUUID());
    setTitle(`${item.title} (Copy)`);
    setChapterName(item.chapterName ?? "");
    setTopicName(item.topicName ?? "");
    setDescription(item.description ?? "");
    setEditSlug(slugify(`${item.slug}-copy`));
    setExamType(item.type ?? "TOPIC_QUIZ");
    setMode(item.mode === "WRITTEN" ? "WRITTEN" : "MCQ");
    setWrittenStyle(item.writtenStyle === "PER_QUESTION" ? "PER_QUESTION" : "PACK");
    setDurationMin(String(item.durationMin));
    setQuestionPdfUrl(item.questionPdfUrl ?? "");
    setAccessTier(normalizeAccessBadge(item.accessTier));
    setIsPublished(false);
    syncModalScope(item.programId || effectiveProgramId);
    loadScopeFromBlueprint(item);
    const ids = [
      ...new Set(
        (item.blueprint ?? []).flatMap((r) => r.questionIds ?? []).filter(Boolean)
      ),
    ];
    setPickerTab(ids.length > 0 ? "selected" : "available");
    setActionError(null);
    setModalOpen(true);
  };

  const validate = (): string | null => {
    if (!title.trim()) return "Title is required";
    if (!Number.parseInt(durationMin, 10) || Number.parseInt(durationMin, 10) < 1) {
      return "Duration must be at least 1 minute";
    }
    if (!effectiveModalProgramId) return "Select a curriculum, subject, and program";
    if (selectedQuestionIds.length < 1) {
      return "Select at least one question from the Questionbank";
    }
    return null;
  };

  const onSave = async () => {
    const err = validate();
    if (err) {
      setActionError(err);
      return;
    }
    if (!effectiveModalProgramId) {
      setActionError("Select a program first");
      return;
    }
    setActionError(null);

    const slugParts = [
      chapterName.trim(),
      examType === "TOPIC_QUIZ" ? topicName.trim() : "",
      title.trim(),
    ].filter(Boolean);
    const slug = (editSlug || slugify(slugParts.join("-")) || slugify(title)).trim();
    const blueprint = [
      {
        ...(topicId ? { topicId } : {}),
        ...(subtopicId ? { subtopicId } : {}),
        count: selectedQuestionIds.length,
        questionIds: selectedQuestionIds,
      },
    ];

    const payload = {
      title: title.trim(),
      slug,
      chapterName: chapterName.trim() || null,
      topicName: examType === "TOPIC_QUIZ" ? topicName.trim() || null : null,
      description: description.trim(),
      type: examType,
      mode,
      writtenStyle: mode === "WRITTEN" ? writtenStyle : undefined,
      durationMin: Number.parseInt(durationMin, 10),
      questionPdfUrl: questionPdfUrl.trim() || null,
      totalQuestions: selectedQuestionIds.length,
      blueprint,
      accessTier,
      isPublished,
      order: editId
        ? (templates.find((t) => t.id === editId)?.order ?? templates.length)
        : templates.length,
      isActive: true,
    };

    try {
      if (editId) {
        await updateTemplate.mutateAsync({
          id: editId,
          payload: {
            ...payload,
            passMarkPercent: mode === "WRITTEN" ? null : 50,
          } as import("@/types/practice-exam.types").UpdatePracticeExamTemplateInput,
        });
      } else {
        await createTemplate.mutateAsync({
          id: activeExamId,
          programId: effectiveModalProgramId,
          ...(courseId ? { courseId } : {}),
          ...payload,
          passMarkPercent: mode === "WRITTEN" ? undefined : 50,
        });
        // Keep page list on the program we just created into
        if (useLinkedOnly) {
          setLinkedProgramId(effectiveModalProgramId);
        } else {
          const path = findProgramPath(subjectsTree, effectiveModalProgramId);
          if (path) {
            setCategoryId(path.categoryId);
            setSubjectId(path.subjectId);
            setProgramId(path.programId);
          }
        }
      }
      setModalOpen(false);
      resetForm();
    } catch (saveErr) {
      setActionError((saveErr as ApiError)?.message || "Failed to save template");
    }
  };

  const onConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTemplate.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch (delErr) {
      setActionError((delErr as ApiError)?.message || "Failed to delete template");
    }
  };

  if (useLinkedOnly && (!linkedPrograms || linkedPrograms.length === 0)) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Link at least one subject program in the Subjects tab before creating Practice Exams for this
        course.
      </div>
    );
  }

  if (isLoading && templates.length === 0 && Boolean(effectiveProgramId)) {
    return (
      <div className="space-y-6">
        {!embedded ? (
          <PageHeader
            title="Practice Exams"
            description="Create and manage MCQ & Written practice exams."
            className="mb-0"
          />
        ) : null}
        <PageLoader label="Loading practice exams..." />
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
                title="Practice Exams"
                description="Create, edit, publish, or delete templates. Students take them from the subject Practice Exams hub."
                className="mb-0"
              />
            ) : (
              <div>
                <h3 className="text-base font-bold text-foreground">Course Practice Exams</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Exams created here belong to this course only.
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
              {!embedded ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  asChild
                >
                  <Link href={ROUTES.admin.practiceExamMarking}>Written Marking</Link>
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!effectiveProgramId || templates.length === 0}
                onClick={() => {
                  const defaultType = typeFilter === "ALL" ? "TOPIC_QUIZ" : typeFilter;
                  setRenameType(defaultType);
                  setRenameOldChapter("");
                  setRenameNewChapter("");
                  setRenameOldTopic("");
                  setRenameNewTopic("");
                  setRenameModalOpen(true);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Rename Chapter / Topic / Mock
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!effectiveProgramId}
                onClick={() => openCreate({ mode: "WRITTEN" })}
              >
                <Plus className="h-4 w-4" />
                New Written
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!effectiveProgramId}
                onClick={() => {
                  openCreate({ mode: "MCQ" });
                  openPdfImport();
                }}
              >
                <Upload className="h-4 w-4" />
                Import PDF Exam
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!effectiveProgramId}
                onClick={() => openCreate({ mode: "MCQ" })}
              >
                <Plus className="h-4 w-4" />
                New MCQ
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
            <div className="grid gap-3 sm:grid-cols-3">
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
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5">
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
                      {p.name}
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
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                {stats.total} total
              </span>
              <span className="rounded-lg bg-[#ecfdf3] px-2.5 py-1 text-xs font-semibold text-[var(--accent-green)]">
                {stats.published} published
              </span>
              <span className="rounded-lg bg-[#fff8ef] px-2.5 py-1 text-xs font-semibold text-[#9a3412]">
                {stats.draft} draft
              </span>
              <span className="rounded-lg bg-primary-muted px-2.5 py-1 text-xs font-semibold text-primary">
                {stats.mcq} MCQ
              </span>
              <span className="rounded-lg bg-primary-muted px-2.5 py-1 text-xs font-semibold text-primary">
                {stats.written} Written
              </span>
              <Link
                href={ROUTES.subjectResource(selectedProgram.slug, "practice-exams")}
                className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                target="_blank"
              >
                Open student hub
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          ) : null}
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title or slug…"
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["ALL", "All Types"],
                  ["TOPIC_QUIZ", "Topical Tests"],
                  ["LADDER", "Chapter-wise Tests"],
                  ["MOCK", "Mock Tests"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTypeFilter(id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                    typeFilter === id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              ))}
              <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />
              {(
                [
                  ["ALL", "All"],
                  ["MCQ", "MCQ"],
                  ["WRITTEN", "Written"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setModeFilter(id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                    modeFilter === id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              ))}
              <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />
              {(
                [
                  ["ALL", "All status"],
                  ["PUBLISHED", "Published"],
                  ["DRAFT", "Draft"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStatusFilter(id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                    statusFilter === id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredTemplates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
              <p className="text-sm text-muted-foreground">
                {templates.length === 0
                  ? "No practice exams yet for this program."
                  : "No exams match your filters."}
              </p>
              {templates.length === 0 ? (
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button type="button" size="sm" onClick={() => openCreate({ mode: "MCQ" })}>
                    <Plus className="h-4 w-4" />
                    Create MCQ exam
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openCreate({ mode: "WRITTEN" })}
                  >
                    <Plus className="h-4 w-4" />
                    Create Written exam
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      openCreate({ mode: "MCQ" });
                      openPdfImport();
                    }}
                  >
                    <Upload className="mr-1.5 h-3.5 w-3.5" />
                    Import from PDF
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTemplates.map((item) => {
                const itemQuestions = item.questions ?? [];
                const isExpanded = expandedExamIds.has(item.id);

                return (
                  <div
                    key={item.id}
                    className={cn(
                      "rounded-xl border border-border px-4 py-3 transition",
                      !item.isActive && "border-dashed opacity-70",
                      !item.isPublished && "bg-muted/20"
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-foreground">{item.title}</p>
                          {item.chapterName ? (
                            <span className="rounded-md border border-primary/30 bg-primary/5 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                              {item.chapterName}
                            </span>
                          ) : null}
                          {item.type === "TOPIC_QUIZ" && item.topicName ? (
                            <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                              {item.topicName}
                            </span>
                          ) : null}
                          <span className="rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-[10px] font-bold uppercase text-foreground">
                            {practiceExamTypeLabel(item.type)}
                          </span>
                          <span
                            className={cn(
                              "rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase",
                              item.mode === "WRITTEN"
                                ? "bg-[#eff6ff] text-[#1d4ed8]"
                                : "bg-primary-muted text-primary"
                            )}
                          >
                            {modeLabel(item.mode)}
                          </span>
                          {item.mode === "WRITTEN" ? (
                            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                              {writtenStyleLabel(item.writtenStyle)}
                            </span>
                          ) : null}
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
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>
                            {item.totalQuestions}Q · {item.durationMin} min · {scopeLabel(item, qbTopics)}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleExpandExam(item.id)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-semibold transition cursor-pointer select-none",
                              isExpanded
                                ? "border-primary bg-primary text-white shadow-sm"
                                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-sm"
                            )}
                          >
                            <ChevronDown
                              className={cn(
                                "h-3.5 w-3.5 transition-transform duration-200",
                                isExpanded && "rotate-180"
                              )}
                            />
                            <span>
                              {isExpanded ? "Hide Questions" : "Questions"} ({itemQuestions.length})
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => openEdit(item)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => openDuplicate(item)}
                          title="Duplicate"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            void updateTemplate.mutateAsync({
                              id: item.id,
                              payload: { isPublished: !item.isPublished },
                            })
                          }
                        >
                          {item.isPublished ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              Unpublish
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              Publish
                            </>
                          )}
                        </Button>
                        {selectedProgram && item.isPublished ? (
                          <Button type="button" size="sm" variant="ghost" asChild>
                            <Link
                              href={ROUTES.subjectPracticeExamTake(selectedProgram.slug, item.slug)}
                              target="_blank"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              View
                            </Link>
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-accent hover:bg-[#fff1ee] hover:text-accent"
                          disabled={busy}
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </div>

                    {/* Expandable Dropdown: Questions list for this exam */}
                    {isExpanded && (
                      <div className="mt-3.5 border-t border-slate-200 pt-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-800">
                              Questions in this Exam ({itemQuestions.length})
                            </span>
                            <span className="rounded bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              Total Marks: {itemQuestions.reduce((sum, q) => sum + (q.marks ?? 1), 0)}
                            </span>
                            <span className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                              {itemQuestions.filter((q) => q.questionType === "MULTIPLE_CHOICE").length} MCQ
                            </span>
                            <span className="rounded bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                              {itemQuestions.filter((q) => q.questionType !== "MULTIPLE_CHOICE").length} Written
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs font-semibold"
                              onClick={() => {
                                setDropdownActionExam(item);
                                setPdfImportOpen(true);
                              }}
                            >
                              <Upload className="h-3.5 w-3.5" />
                              Import PDF
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              className="h-8 text-xs font-semibold"
                              onClick={() => {
                                setDropdownActionExam(item);
                                setNewQuestionOpen(true);
                              }}
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add Question
                            </Button>
                          </div>
                        </div>

                        {itemQuestions.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center">
                            <p className="text-xs text-slate-500">No questions in this practice exam yet.</p>
                            <div className="mt-3 flex justify-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setDropdownActionExam(item);
                                  setPdfImportOpen(true);
                                }}
                              >
                                <Upload className="h-3.5 w-3.5" />
                                Import from PDF
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => {
                                  setDropdownActionExam(item);
                                  setNewQuestionOpen(true);
                                }}
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Add Question
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {itemQuestions.map((q, qIndex) => {
                              const isExclusive = Boolean(q.practiceExamId);
                              const hasMarkScheme = Boolean(q.markScheme && q.markScheme.trim().length > 0);
                              const hasVideo = Boolean(q.videoUrl && q.videoUrl.trim().length > 0);
                              const hasNotes = Boolean(q.notes && q.notes.trim().length > 0);
                              const isMcq = q.questionType === "MULTIPLE_CHOICE";

                              return (
                                <div
                                  key={q.id}
                                  className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-slate-300"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1 space-y-1.5">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="flex h-5 items-center justify-center rounded bg-slate-800 px-1.5 text-[11px] font-bold text-white">
                                          Q{qIndex + 1}
                                        </span>
                                        <span
                                          className={cn(
                                            "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                                            isMcq
                                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                                              : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                          )}
                                        >
                                          {isMcq ? "MCQ" : "Written"}
                                        </span>
                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                          {q.marks ?? 1} {q.marks === 1 ? "mark" : "marks"}
                                        </span>
                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                          {q.difficulty}
                                        </span>
                                        {isExclusive && (
                                          <span className="rounded border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-[10px] font-bold text-purple-700">
                                            Exam Exclusive
                                          </span>
                                        )}
                                      </div>

                                      <p className="line-clamp-2 text-xs font-medium text-slate-800 leading-relaxed">
                                        {richTextToPlain(q.prompt) || "No prompt text"}
                                      </p>

                                      {q.diagramUrl && (
                                        <div className="flex items-center gap-2 pt-0.5">
                                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                                            <ImageIcon className="h-3.5 w-3.5" /> Diagram attached
                                          </span>
                                        </div>
                                      )}

                                      {isMcq && q.options && q.options.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                          {q.options.map((opt, optIdx) => {
                                            const letter = String.fromCharCode(65 + optIdx);
                                            const isCorrect = q.correctAnswer === letter;
                                            return (
                                              <span
                                                key={optIdx}
                                                className={cn(
                                                  "rounded px-2 py-0.5 text-[11px] border",
                                                  isCorrect
                                                    ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-bold"
                                                    : "bg-slate-50 border-slate-200 text-slate-600 font-normal"
                                                )}
                                              >
                                                <span className="font-semibold">{letter}:</span> {richTextToPlain(opt)}
                                              </span>
                                            );
                                          })}
                                        </div>
                                      )}

                                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                        <span
                                          className={cn(
                                            "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold",
                                            hasMarkScheme
                                              ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                                              : "border border-slate-200 bg-slate-100 text-slate-400"
                                          )}
                                        >
                                          <FileText className="h-3 w-3" />
                                          <span>{hasMarkScheme ? "Mark Scheme ✓" : "No Mark Scheme"}</span>
                                        </span>

                                        <span
                                          className={cn(
                                            "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold",
                                            hasVideo
                                              ? "border border-indigo-200 bg-indigo-50 text-indigo-700"
                                              : "border border-slate-200 bg-slate-100 text-slate-400"
                                          )}
                                        >
                                          <Video className="h-3 w-3" />
                                          <span>{hasVideo ? "Video Solution ✓" : "No Video"}</span>
                                        </span>

                                        <span
                                          className={cn(
                                            "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold",
                                            hasNotes
                                              ? "border border-amber-200 bg-amber-50 text-amber-800"
                                              : "border border-slate-200 bg-slate-100 text-slate-400"
                                          )}
                                        >
                                          <BookOpen className="h-3 w-3" />
                                          <span>{hasNotes ? "Notes / Key Concepts ✓" : "No Notes"}</span>
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1">
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-8 px-2.5 text-xs font-semibold"
                                        onClick={() => {
                                          const row = toPickerRow(q, effectiveNewQuestionSubtopicId);
                                          setEditingQuestionRow(row);
                                        }}
                                        title="Edit question prompt, options, mark scheme, notes, and video"
                                      >
                                        <Pencil className="h-3.5 w-3.5 text-slate-600" />
                                        <span>Edit</span>
                                      </Button>

                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-8 px-2.5 text-xs text-slate-600 hover:text-slate-900"
                                        onClick={() => handleRemoveQuestionFromExam(item, q.id)}
                                        title="Remove from this exam"
                                      >
                                        <MinusCircle className="h-3.5 w-3.5 text-slate-500" />
                                        <span>Remove</span>
                                      </Button>

                                      {isExclusive && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          className="h-8 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                                          onClick={() => setQuestionToDelete(toPickerRow(q, effectiveNewQuestionSubtopicId))}
                                          title="Permanently delete this exclusive question"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <AdminModal
        open={modalOpen}
        title={editId ? "Edit practice exam" : "Create practice exam"}
        description="Choose curriculum → subject → program, then pick questions."
        onClose={() => !busy && setModalOpen(false)}
        className="sm:max-w-2xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
              />
              Publish
            </label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="button" disabled={busy} onClick={() => void onSave()}>
                {busy ? "Saving…" : editId ? "Save" : "Create"}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {actionError ? (
            <p className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
              {actionError}
            </p>
          ) : null}

          {/* Exam Category (Topical Tests / Chapter-wise Tests / Mock Tests) */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Exam Category / Test Type
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {PRACTICE_EXAM_CATEGORIES.map((cat) => {
                const active = examType === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={busy}
                    onClick={() => setExamType(cat.id)}
                    className={cn(
                      "flex flex-col items-start rounded-xl border p-2.5 text-left transition",
                      active
                        ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                        : "border-border bg-card hover:border-primary/40"
                    )}
                  >
                    <span className="text-sm font-semibold text-foreground">{cat.label}</span>
                    <span className="mt-0.5 text-[11px] text-muted-foreground leading-tight">
                      {cat.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="inline-flex w-full rounded-xl border border-border bg-muted/40 p-1">
            {EXAM_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  if (m === mode) return;
                  setMode(m);
                  if (m === "WRITTEN") setWrittenStyle("PACK");
                  setSelectedQuestionIds([]);
                  setPickerTab("available");
                }}
                className={cn(
                  "flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition",
                  mode === m
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {modeLabel(m)}
              </button>
            ))}
          </div>

          {mode === "WRITTEN" ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold">Student submission style</p>
              <div className="inline-flex w-full rounded-xl border border-border bg-muted/40 p-1">
                {WRITTEN_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setWrittenStyle(style)}
                    className={cn(
                      "flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition",
                      writtenStyle === style
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {writtenStyleLabel(style)}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {writtenStyle === "PER_QUESTION"
                  ? "Students answer one question at a time and upload a file for each question. Works for a single-question exam or many questions."
                  : "Students download the full question paper and upload one answer script for the whole exam."}
              </p>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">
                {examType === "MOCK" ? "Mock/Model Test Name" : "Chapter Name"}
              </span>
              <Input
                list="pe-chapter-suggestions"
                value={chapterName}
                onChange={(e) => setChapterName(e.target.value)}
                placeholder={
                  examType === "MOCK"
                    ? "e.g. Mock/Model-1"
                    : examType === "LADDER"
                      ? "e.g. Chapter-1 Motion, Force and Energy"
                      : "e.g. Motion, Forces and Energy"
                }
              />
              <datalist id="pe-chapter-suggestions">
                {[
                  ...new Set(
                    templates
                      .filter((t) => (t.type ?? "TOPIC_QUIZ") === examType && t.chapterName)
                      .map((t) => t.chapterName as string)
                  ),
                ].map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </label>

            {examType === "TOPIC_QUIZ" ? (
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Topic Name</span>
                <Input
                  list="pe-topic-suggestions"
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="e.g. 1.1 Physical Quantities"
                />
                <datalist id="pe-topic-suggestions">
                  {[
                    ...new Set(
                      templates
                        .filter(
                          (t) =>
                            (t.type ?? "TOPIC_QUIZ") === "TOPIC_QUIZ" &&
                            t.topicName &&
                            (!chapterName.trim() || t.chapterName === chapterName.trim())
                        )
                        .map((t) => t.topicName as string)
                    ),
                  ].map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
            ) : null}
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Paper Name (Title)</span>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Paper-11"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Optional short description for students"
              className="flex min-h-[80px] w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Access</span>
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
              <span className="text-sm font-semibold">Duration (min)</span>
              <Input
                type="number"
                min={1}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
              />
            </label>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">Question Paper PDF (Optional)</p>
                <p className="text-xs text-muted-foreground">
                  Upload a PDF of the questions. Students will see a “Download questions” button to download this PDF when starting the exam.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={questionPdfInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
                      setActionError("Please select a valid PDF file.");
                      return;
                    }
                    setActionError(null);
                    setPdfUploading(true);
                    try {
                      const uploaded = await uploadService.upload(file, "questionbank");
                      setQuestionPdfUrl(uploaded.url);
                    } catch (err) {
                      setActionError((err as ApiError)?.message || "Failed to upload question PDF");
                    } finally {
                      setPdfUploading(false);
                    }
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || pdfUploading}
                  onClick={() => questionPdfInputRef.current?.click()}
                >
                  {pdfUploading ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {pdfUploading ? "Uploading..." : questionPdfUrl ? "Replace PDF" : "Upload PDF"}
                </Button>
              </div>
            </div>
            {questionPdfUrl ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                <a
                  href={questionPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-w-0 items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{questionPdfUrl.split("/").pop() || "Question Paper.pdf"}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={() => setQuestionPdfUrl("")}
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="Remove uploaded PDF"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Questionbank scope
            </p>
            {notice ? (
            <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800">
              {notice}
            </div>
          ) : null}

          {useLinkedOnly ? (
              <label className="block max-w-md space-y-1.5">
                <span className="text-sm font-semibold">Linked subject program</span>
                <select
                  value={effectiveModalProgramId}
                  disabled={busy || scopeLocked}
                  onChange={(e) => {
                    setModalProgramId(e.target.value);
                    clearQuestionScope();
                  }}
                  className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm disabled:opacity-60"
                >
                  {(linkedPrograms ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.subjectName} · {p.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Curriculum</span>
                  <select
                    value={modalCategoryId || subjectsTree[0]?.id || ""}
                    disabled={busy || scopeLocked}
                    onChange={(e) => {
                      setModalCategoryId(e.target.value);
                      setModalSubjectId("");
                      setModalProgramId("");
                      clearQuestionScope();
                    }}
                    className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm disabled:opacity-60"
                  >
                    {subjectsTree.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Subject</span>
                  <select
                    value={modalSubjectId || modalSubjects[0]?.id || ""}
                    disabled={busy || scopeLocked || modalSubjects.length === 0}
                    onChange={(e) => {
                      setModalSubjectId(e.target.value);
                      setModalProgramId("");
                      clearQuestionScope();
                    }}
                    className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm disabled:opacity-60"
                  >
                    {modalSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Program</span>
                  <select
                    value={effectiveModalProgramId}
                    disabled={busy || scopeLocked || modalPrograms.length === 0}
                    onChange={(e) => {
                      setModalProgramId(e.target.value);
                      clearQuestionScope();
                    }}
                    className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm disabled:opacity-60"
                  >
                    {modalPrograms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {scopeLocked ? (
              <p className="text-xs text-muted-foreground">
                {useLinkedOnly
                  ? "Program stays fixed while editing this exam."
                  : "Curriculum / subject / program stay fixed while editing this exam."}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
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
                  <option value="">All topics</option>
                  {qbTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Subtopic</span>
                <select
                  value={subtopicId}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSubtopicId(next);
                    if (next && !topicId) {
                      const owner = qbTopics.find((t) =>
                        t.subtopics.some((s) => s.id === next)
                      );
                      if (owner) setTopicId(owner.id);
                    }
                  }}
                  disabled={subtopicOptions.length === 0}
                  className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm disabled:opacity-60"
                >
                  <option value="">
                    {subtopicOptions.length === 0
                      ? "No subtopics in Questionbank"
                      : "All subtopics"}
                  </option>
                  {subtopicOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {subtopicOptions.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Subtopics come from Questionbank study sets (e.g. “1.1 Linear Equations”
                under a topic). Add them under Questionbank first.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Subtopic = Questionbank study set under a topic (e.g. Algebra → 1.1 Linear
                Equations).
              </p>
            )}
          </div>

          <div className="space-y-2">
            {courseId ? (
              <p className="text-xs text-muted-foreground">
                Questions already used in this course&apos;s Practice Exams or Past Papers are
                hidden.
              </p>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border px-3 py-2.5">
              <p className="text-xs text-muted-foreground">
                {newQuestionStudySets.length === 0
                  ? "Add a Questionbank study set to this program to create new questions here."
                  : "Need questions from a PDF or not in Questionbank? Import PDF or create directly here — questions are saved to the study set and added to this exam."}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || newQuestionStudySets.length === 0}
                  onClick={openPdfImport}
                >
                  <Upload className="mr-1.5 h-3.5 w-3.5" />
                  Import PDF
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={busy || newQuestionStudySets.length === 0}
                  onClick={openNewQuestion}
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  New {mode === "WRITTEN" ? "written" : "MCQ"} question
                </Button>
              </div>
            </div>
            <div className="inline-flex w-full rounded-xl border border-border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => setPickerTab("selected")}
                className={cn(
                  "flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition",
                  pickerTab === "selected"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Selected ({totalQuestions})
              </button>
              <button
                type="button"
                onClick={() => setPickerTab("available")}
                className={cn(
                  "flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition",
                  pickerTab === "available"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Available ({filteredAvailableQuestions.length})
              </button>
            </div>

            {pickerTab === "selected" ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    Already in this exam ({mode === "WRITTEN" ? "written" : "MCQ"})
                  </span>
                  {selectedQuestions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {mode === "WRITTEN" ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={generateSelectedWrittenPaper}
                        >
                          <Download className="mr-1.5 h-3.5 w-3.5" />
                          Generate paper ({selectedQuestions.length})
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={clearAllSelected}
                      >
                        Clear all
                      </Button>
                    </div>
                  ) : null}
                </div>
                {selectedQuestions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
                    No questions selected yet. Add some from Available, or create a new one above.
                  </p>
                ) : (
                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-border p-2">
                    {selectedQuestions.map((q, index) => {
                      const hasMarkScheme = Boolean(q.markScheme && q.markScheme.trim());
                      const hasVideo = Boolean(q.videoUrl && q.videoUrl.trim());
                      const hasNotes = Boolean(q.notes && q.notes.trim());
                      const hasDiagram = Boolean(q.diagramUrl && q.diagramUrl.trim());

                      return (
                        <div
                          key={q.id}
                          className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 shadow-sm transition hover:border-primary/40 sm:flex-row sm:items-start sm:justify-between"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-2.5">
                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                              {index + 1}
                            </span>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-foreground">
                                  #{q.number}
                                </span>
                                <span
                                  className={cn(
                                    "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                                    q.questionType === "MULTIPLE_CHOICE"
                                      ? "bg-blue-100 text-blue-700"
                                      : "bg-purple-100 text-purple-700"
                                  )}
                                >
                                  {q.questionType === "MULTIPLE_CHOICE" ? "MCQ" : "Written"}
                                </span>
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                                  {q.marks || 1} {q.marks === 1 ? "mark" : "marks"}
                                </span>
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  {q.difficulty}
                                </span>
                              </div>

                              <p className="line-clamp-2 text-xs font-medium text-foreground leading-relaxed">
                                {richTextToPlain(q.prompt) || "No prompt text"}
                              </p>

                              <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                                <span>{q.topicTitle}</span>
                                <span>·</span>
                                <span>{q.subtopicTitle}</span>
                              </div>

                              {/* Questionbank Features Status Badges */}
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold",
                                    hasMarkScheme
                                      ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border border-slate-200 bg-slate-100 text-slate-500"
                                  )}
                                  title={hasMarkScheme ? "Mark scheme attached" : "No mark scheme yet"}
                                >
                                  <FileText className="h-3 w-3" />
                                  <span>{hasMarkScheme ? "Mark Scheme ✓" : "No Mark Scheme"}</span>
                                </span>

                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold",
                                    hasVideo
                                      ? "border border-indigo-200 bg-indigo-50 text-indigo-700"
                                      : "border border-slate-200 bg-slate-100 text-slate-500"
                                  )}
                                  title={hasVideo ? "Video solution attached" : "No video solution yet"}
                                >
                                  <Video className="h-3 w-3" />
                                  <span>{hasVideo ? "Video Solution ✓" : "No Video"}</span>
                                </span>

                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold",
                                    hasNotes
                                      ? "border border-amber-200 bg-amber-50 text-amber-800"
                                      : "border border-slate-200 bg-slate-100 text-slate-500"
                                  )}
                                  title={hasNotes ? "Question notes attached" : "No notes yet"}
                                >
                                  <BookOpen className="h-3 w-3" />
                                  <span>{hasNotes ? "Notes ✓" : "No Notes"}</span>
                                </span>

                                {q.raw.practiceExamId ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                                    <Sparkles className="h-3 w-3" />
                                    <span>Exam Exclusive</span>
                                  </span>
                                ) : null}

                                {hasDiagram ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                                    <ImageIcon className="h-3 w-3" />
                                    <span>Diagram ✓</span>
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => setEditingQuestionRow(q)}
                              className="text-xs"
                            >
                              <Pencil className="mr-1 h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                              disabled={busy}
                              onClick={() => setQuestionToDelete(q)}
                              title="Delete question permanently from database"
                            >
                              <Trash2 className="mr-1 h-3.5 w-3.5" />
                              Delete
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="text-xs text-muted-foreground hover:bg-muted"
                              disabled={busy}
                              onClick={() => removeQuestion(q.id)}
                              title="Unselect question from this exam"
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    Add from Questionbank ({mode === "WRITTEN" ? "written" : "MCQ"})
                  </span>
                  {filteredAvailableQuestions.length > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={addAllAvailable}
                    >
                      Select all
                    </Button>
                  ) : null}
                </div>
                {filteredAvailableQuestions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
                    {allModeQuestions.length === 0
                      ? mode === "WRITTEN"
                        ? "No written questions in this program yet. Create one with “New written question” above."
                        : "No MCQ questions in this program yet. Create one with “New MCQ question” above."
                      : totalQuestions > 0
                        ? "All matching questions are already selected. Change topic/subtopic filter or clear some from Selected."
                        : "No questions match this topic/subtopic filter."}
                  </p>
                ) : (
                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-border p-2">
                    {filteredAvailableQuestions.map((q) => {
                      const hasMarkScheme = Boolean(q.markScheme && q.markScheme.trim());
                      const hasVideo = Boolean(q.videoUrl && q.videoUrl.trim());
                      const hasNotes = Boolean(q.notes && q.notes.trim());
                      const hasDiagram = Boolean(q.diagramUrl && q.diagramUrl.trim());

                      return (
                        <div
                          key={q.id}
                          className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 shadow-sm transition hover:border-primary/40 sm:flex-row sm:items-start sm:justify-between"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-2.5">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-foreground">
                                  #{q.number}
                                </span>
                                <span
                                  className={cn(
                                    "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                                    q.questionType === "MULTIPLE_CHOICE"
                                      ? "bg-blue-100 text-blue-700"
                                      : "bg-purple-100 text-purple-700"
                                  )}
                                >
                                  {q.questionType === "MULTIPLE_CHOICE" ? "MCQ" : "Written"}
                                </span>
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                                  {q.marks || 1} {q.marks === 1 ? "mark" : "marks"}
                                </span>
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  {q.difficulty}
                                </span>
                              </div>

                              <p className="line-clamp-2 text-xs font-medium text-foreground leading-relaxed">
                                {richTextToPlain(q.prompt) || "No prompt text"}
                              </p>

                              <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                                <span>{q.topicTitle}</span>
                                <span>·</span>
                                <span>{q.subtopicTitle}</span>
                              </div>

                              {/* Questionbank Features Status Badges */}
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold",
                                    hasMarkScheme
                                      ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border border-slate-200 bg-slate-100 text-slate-500"
                                  )}
                                  title={hasMarkScheme ? "Mark scheme attached" : "No mark scheme yet"}
                                >
                                  <FileText className="h-3 w-3" />
                                  <span>{hasMarkScheme ? "Mark Scheme ✓" : "No Mark Scheme"}</span>
                                </span>

                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold",
                                    hasVideo
                                      ? "border border-indigo-200 bg-indigo-50 text-indigo-700"
                                      : "border border-slate-200 bg-slate-100 text-slate-500"
                                  )}
                                  title={hasVideo ? "Video solution attached" : "No video solution yet"}
                                >
                                  <Video className="h-3 w-3" />
                                  <span>{hasVideo ? "Video Solution ✓" : "No Video"}</span>
                                </span>

                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold",
                                    hasNotes
                                      ? "border border-amber-200 bg-amber-50 text-amber-800"
                                      : "border border-slate-200 bg-slate-100 text-slate-500"
                                  )}
                                  title={hasNotes ? "Question notes attached" : "No notes yet"}
                                >
                                  <BookOpen className="h-3 w-3" />
                                  <span>{hasNotes ? "Notes ✓" : "No Notes"}</span>
                                </span>

                                {hasDiagram ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                                    <ImageIcon className="h-3 w-3" />
                                    <span>Diagram ✓</span>
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => setEditingQuestionRow(q)}
                              className="text-xs"
                            >
                              <Pencil className="mr-1 h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="text-xs"
                              disabled={busy}
                              onClick={() => addQuestion(q.id)}
                            >
                              <Plus className="mr-1 h-3.5 w-3.5" />
                              Add
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            <p className="text-xs text-muted-foreground">
              Selected questions stay out of Available, so the same question cannot be added twice.
            </p>
          </div>

          <p className="text-xs text-muted-foreground">
            {mode === "WRITTEN"
              ? writtenStyle === "PER_QUESTION"
                ? "Students download the same question paper, then upload one answer file per question."
                : "Students download the same question paper and upload one full answer script."
              : "Students answer MCQs online — auto-marked after submit."}
          </p>
        </div>
      </AdminModal>

      {/* Edit existing question in Questionbank & Exam */}
      <QbQuestionFormModal
        open={Boolean(editingQuestionRow)}
        onClose={() => setEditingQuestionRow(null)}
        question={editingQuestionRow?.raw ?? null}
        subtopicId={editingQuestionRow?.subtopicId ?? effectiveNewQuestionSubtopicId}
        paperConfig={editingQuestionRow?.paperConfig ?? newQuestionStudySet?.paperConfig ?? {}}
        paperTabs={editingQuestionRow?.paperTabs ?? newQuestionStudySet?.paperTabs ?? []}
        lockedKind={editingQuestionRow?.raw?.questionType === "MULTIPLE_CHOICE" ? "MCQ" : "WRITTEN"}
        description="Edit this question. All Questionbank features (Prompt, Marks, Options, Mark Scheme, Video Solution, Notes, Diagram) are saved to Questionbank and updated in this exam."
        onSaved={() => {
          setEditingQuestionRow(null);
          void refetchQbTopics();
          void refetch();
        }}
      />

      {/* Create brand new question in Questionbank & Exam */}
      <QbQuestionFormModal
        open={newQuestionOpen}
        onClose={() => {
          setNewQuestionOpen(false);
          setDropdownActionExam(null);
        }}
        subtopicId={effectiveNewQuestionSubtopicId}
        practiceExamId={dropdownActionExam ? dropdownActionExam.id : activeExamId}
        paperConfig={newQuestionStudySet?.paperConfig ?? {}}
        paperTabs={newQuestionStudySet?.paperTabs ?? []}
        lockedKind={dropdownActionExam?.mode ?? mode}
        description="Saved exclusively for this practice exam. Will not appear in Questionbank."
        header={
          <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-3 text-xs text-purple-900">
            <span className="font-semibold">Practice Exam Exclusive Question</span>
            <p className="mt-0.5 text-[11px] text-purple-700">
              This question will be saved only for this exam and will not show up in the Questionbank.
            </p>
          </div>
        }
        onSaved={async (saved) => {
          setNewQuestionOpen(false);
          if (dropdownActionExam) {
            const curBp = dropdownActionExam.blueprint?.length
              ? dropdownActionExam.blueprint
              : [{ count: 0, questionIds: [] }];
            const updatedBp = curBp.map((r, idx) => {
              if (idx === 0) {
                const nextIds = [...(r.questionIds ?? []), saved.id];
                return { ...r, questionIds: nextIds, count: nextIds.length };
              }
              return r;
            });
            const total = [...new Set(updatedBp.flatMap((r) => r.questionIds ?? []))].length;
            try {
              await updateTemplate.mutateAsync({
                id: dropdownActionExam.id,
                payload: {
                  blueprint: updatedBp,
                  totalQuestions: total,
                },
              });
            } catch (err) {
              console.error(err);
            }
            setDropdownActionExam(null);
          } else {
            addQuestion(saved.id);
            setPickerTab("selected");
          }
          void refetchQbTopics();
          void refetch();
        }}
      />

      <QbPdfImportModal
        open={pdfImportOpen}
        onClose={() => {
          setPdfImportOpen(false);
          setDropdownActionExam(null);
        }}
        subtopicId={effectiveNewQuestionSubtopicId}
        practiceExamId={dropdownActionExam ? dropdownActionExam.id : activeExamId}
        initialPaper={(dropdownActionExam?.mode ?? mode) === "WRITTEN" ? "PAPER_2" : "PAPER_1"}
        paperTabs={newQuestionStudySet?.paperTabs ?? ["PAPER_1", "PAPER_2"]}
        paperConfig={newQuestionStudySet?.paperConfig ?? {}}
        lockedKind={dropdownActionExam?.mode ?? mode}
        header={
          <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-3 text-xs text-purple-900">
            <span className="font-semibold">Practice Exam Exclusive Questions</span>
            <p className="mt-0.5 text-[11px] text-purple-700">
              Questions imported here will belong exclusively to this practice exam and will NOT appear in Questionbank or any other exam.
            </p>
          </div>
        }
        onSuccess={async (_count, createdIds) => {
          setPdfImportOpen(false);
          if (dropdownActionExam && createdIds && createdIds.length > 0) {
            const curBp = dropdownActionExam.blueprint?.length
              ? dropdownActionExam.blueprint
              : [{ count: 0, questionIds: [] }];
            const updatedBp = curBp.map((r, idx) => {
              if (idx === 0) {
                const nextIds = [...(r.questionIds ?? []), ...createdIds];
                return { ...r, questionIds: nextIds, count: nextIds.length };
              }
              return r;
            });
            const total = [...new Set(updatedBp.flatMap((r) => r.questionIds ?? []))].length;
            try {
              await updateTemplate.mutateAsync({
                id: dropdownActionExam.id,
                payload: {
                  blueprint: updatedBp,
                  totalQuestions: total,
                },
              });
            } catch (err) {
              console.error(err);
            }
            setDropdownActionExam(null);
          } else if (createdIds && createdIds.length > 0) {
            setSelectedQuestionIds((prev) => [...new Set([...prev, ...createdIds])]);
            setPickerTab("selected");
          }
          void refetchQbTopics();
          void refetch();
        }}
      />

      <AdminModal
        open={Boolean(questionToDelete)}
        title="Delete question permanently?"
        description={`Are you sure you want to delete Question #${questionToDelete?.number}? This will permanently remove it from this practice exam and from the database.`}
        onClose={() => !deleteQbQuestion.isPending && setQuestionToDelete(null)}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={deleteQbQuestion.isPending}
              onClick={() => setQuestionToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={deleteQbQuestion.isPending}
              onClick={async () => {
                if (!questionToDelete) return;
                try {
                  await deleteQbQuestion.mutateAsync(questionToDelete.id);
                  removeQuestion(questionToDelete.id);
                  setQuestionToDelete(null);
                  void refetchQbTopics();
                  void refetch();
                } catch (err) {
                  console.error(err);
                }
              }}
            >
              {deleteQbQuestion.isPending ? "Deleting…" : "Delete permanently"}
            </Button>
          </div>
        }
      >
        <div className="space-y-2 text-sm text-foreground">
          <p className="font-medium line-clamp-3">
            {richTextToPlain(questionToDelete?.prompt ?? "")}
          </p>
          <p className="text-xs text-muted-foreground">
            This cannot be undone. This question will be completely removed.
          </p>
        </div>
      </AdminModal>

      <AdminModal
        open={Boolean(deleteTarget)}
        title="Delete practice exam?"
        description="This cannot be undone. Student attempts for this template will also be removed."
        onClose={() => !busy && setDeleteTarget(null)}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busy}
              className="bg-accent text-white hover:bg-accent/90"
              onClick={() => void onConfirmDelete()}
            >
              {busy ? "Deleting…" : "Delete exam"}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-foreground">
          Delete <strong>{deleteTarget?.title}</strong>?
        </p>
      </AdminModal>

      <AdminModal
        open={renameModalOpen}
        title="Rename Chapter, Topic, or Mock/Model Test"
        description="Update a group name across all matching papers in this program."
        onClose={() => !renameGroup.isPending && setRenameModalOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={renameGroup.isPending}
              onClick={() => setRenameModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                renameGroup.isPending ||
                !effectiveProgramId ||
                (!renameNewChapter.trim() && !renameNewTopic.trim())
              }
              onClick={async () => {
                if (!effectiveProgramId) return;
                await renameGroup.mutateAsync({
                  programId: effectiveProgramId,
                  type: renameType,
                  ...(renameOldChapter ? { oldChapterName: renameOldChapter } : {}),
                  ...(renameNewChapter.trim() ? { newChapterName: renameNewChapter.trim() } : {}),
                  ...(renameType === "TOPIC_QUIZ" && renameOldTopic
                    ? { oldTopicName: renameOldTopic }
                    : {}),
                  ...(renameType === "TOPIC_QUIZ" && renameNewTopic.trim()
                    ? { newTopicName: renameNewTopic.trim() }
                    : {}),
                });
                setRenameModalOpen(false);
              }}
            >
              {renameGroup.isPending ? "Saving…" : "Apply Rename"}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Category</span>
            <select
              value={renameType}
              onChange={(e) => {
                setRenameType(e.target.value as PracticeExamType);
                setRenameOldChapter("");
                setRenameOldTopic("");
              }}
              className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
            >
              {PRACTICE_EXAM_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">
              {renameType === "MOCK" ? "Existing Mock/Model Test" : "Existing Chapter"}
            </span>
            <select
              value={renameOldChapter}
              onChange={(e) => {
                setRenameOldChapter(e.target.value);
                setRenameNewChapter(e.target.value);
                setRenameOldTopic("");
              }}
              className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
            >
              <option value="">Select…</option>
              {[
                ...new Set(
                  templates
                    .filter((t) => (t.type ?? "TOPIC_QUIZ") === renameType && t.chapterName)
                    .map((t) => t.chapterName as string)
                ),
              ].map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">
              {renameType === "MOCK" ? "New Mock/Model Test Name" : "New Chapter Name"}
            </span>
            <Input
              value={renameNewChapter}
              onChange={(e) => setRenameNewChapter(e.target.value)}
              placeholder="Leave blank to keep unchanged"
            />
          </label>

          {renameType === "TOPIC_QUIZ" ? (
            <>
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Existing Topic (optional)</span>
                <select
                  value={renameOldTopic}
                  onChange={(e) => {
                    setRenameOldTopic(e.target.value);
                    setRenameNewTopic(e.target.value);
                  }}
                  className="flex h-10 w-full rounded-xl border border-border bg-card px-3 text-sm"
                >
                  <option value="">All / none</option>
                  {[
                    ...new Set(
                      templates
                        .filter(
                          (t) =>
                            (t.type ?? "TOPIC_QUIZ") === "TOPIC_QUIZ" &&
                            t.topicName &&
                            (!renameOldChapter || t.chapterName === renameOldChapter)
                        )
                        .map((t) => t.topicName as string)
                    ),
                  ].map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">New Topic Name</span>
                <Input
                  value={renameNewTopic}
                  onChange={(e) => setRenameNewTopic(e.target.value)}
                  placeholder="Leave blank to keep unchanged"
                />
              </label>
            </>
          ) : null}
        </div>
      </AdminModal>

      {courseId && linkedPrograms ? (
        <SelectExistingPracticeExamsModal
          open={selectExistingOpen}
          onClose={() => setSelectExistingOpen(false)}
          courseId={courseId}
          linkedPrograms={linkedPrograms}
          initialProgramId={effectiveProgramId}
          existingTitles={new Set(templates.map((t) => t.title.trim().toLowerCase()))}
          onSuccess={(msg) => setNotice(msg)}
        />
      ) : null}
    </>
  );
}
