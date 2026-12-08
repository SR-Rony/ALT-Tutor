"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Eye,
  Expand,
  ExternalLink,
  FileText,
  PlayCircle,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from "lucide-react";
import { AdminModal } from "@/components/admin/shared/admin-modal";
import { Button } from "@/components/ui/button";
import { RichTextContent } from "@/components/ui/rich-text-content";
import { isRichTextEmpty } from "@/lib/rich-text";
import { cn, extractNotesParts, extractMarkSchemeParts } from "@/utils";
import { getInlinePdfUrl } from "@/utils/pdf-viewer";
import {
  DifficultyDots,
  STUDY_QUESTION_LETTERS,
  VideoEmbed,
  mcqAnswerLetters,
  paperDisplayLabel,
  resolveStudyQuestionMcq,
} from "./study-question-helpers";

export type StudyQuestionView = {
  id: string;
  displayNumber: number;
  prompt: string;
  body?: string | null;
  diagramUrl?: string | null;
  difficulty?: string | null;
  paper?: string | null;
  /** Custom paper name from study-set config (e.g. Paper-11). */
  paperLabel?: string | null;
  calculatorAllowed?: boolean | null;
  marks?: number | null;
  options: string[];
  markScheme?: string | null;
  videoUrl?: string | null;
  notes?: string | null;
  correctAnswer?: string | null;
  isCorrect?: boolean | null;
  paperMarkSchemeUrl?: string | null;
  questionType?: string | null;
};

export type StudyQuestionCardProps = {
  question: StudyQuestionView;
  contentMode?: "rich" | "plain";
  solutionsUnlocked?: boolean;
  examMode?: boolean;
  selectedAnswer?: string | null;
  onSelectAnswer?: (letter: string) => void;
  saving?: boolean;
  answerDisabled?: boolean;
  completed?: boolean;
  onToggleComplete?: () => void;
  footer?: ReactNode;
  /** Formula Booklet link is hidden for now; kept so callers don't need to change. */
  formulaBookletHref?: string;
  /** DOM id prefix, e.g. "q", "pe-q", "pp-q" */
  idPrefix?: string;
  /** data-* attribute name without "data-", e.g. "pe-q" → data-pe-q */
  dataAttr?: string;
};

const SIDE_ACTION_CLASS =
  "flex h-9 w-full items-center gap-2 whitespace-nowrap rounded-lg bg-primary-muted/70 px-3 text-sm font-medium text-primary transition hover:bg-primary-muted disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-primary-muted/70";

const SIDE_LINK_CLASS =
  "flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-primary";

function stripMaximumMark(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/<p[^>]*>\s*(?:<[^>]+>)*\s*\[\s*Maximum mark:\s*\d+\s*\]\s*(?:<\/[^>]+>)*\s*<\/p>/gi, "")
    .replace(/\[\s*Maximum mark:\s*\d+\s*\]/gi, "");
}

function ContentBlock({
  htmlOrText,
  contentMode,
  className,
}: {
  htmlOrText: string;
  contentMode: "rich" | "plain";
  className?: string;
}) {
  if (contentMode === "rich") {
    return <RichTextContent html={htmlOrText} className={className} />;
  }
  return <p className={cn("whitespace-pre-wrap", className)}>{htmlOrText}</p>;
}

export function StudyQuestionCard({
  question,
  contentMode = "rich",
  solutionsUnlocked = true,
  examMode = false,
  selectedAnswer,
  onSelectAnswer,
  saving = false,
  answerDisabled = false,
  completed,
  onToggleComplete,
  footer,
  idPrefix = "q",
  dataAttr,
}: StudyQuestionCardProps) {
  const [modal, setModal] = useState<"scheme" | "video" | "notes" | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [localCompleted, setLocalCompleted] = useState(false);
  const [showNotesPdf, setShowNotesPdf] = useState(true);
  const [showSchemePdf, setShowSchemePdf] = useState(true);

  const { text: notesText, pdfUrl: notesPdfUrl } = useMemo(
    () => extractNotesParts(question.notes),
    [question.notes]
  );
  const hasNotes = !isRichTextEmpty(notesText) || Boolean(notesPdfUrl);

  const { text: schemeText, pdfUrl: schemePdfUrl } = useMemo(
    () => extractMarkSchemeParts(question.markScheme),
    [question.markScheme]
  );

  const isCompleted = completed ?? localCompleted;
  const toggleComplete =
    onToggleComplete ?? (() => setLocalCompleted((v) => !v));

  const qLabel = `Question ${question.displayNumber}`;
  const isMcq = resolveStudyQuestionMcq(question);
  const filledOptions = question.options
    .map((opt, index) => ({ opt, index }))
    .filter(({ opt }) => !isRichTextEmpty(opt));
  const hasOptionList = filledOptions.length >= 2;
  const selected = selectedAnswer ?? null;
  const answered = selected !== null;
  const correctAnswer = (question.correctAnswer ?? "").toUpperCase();
  const correct = question.isCorrect === true;
  const videoUrl = question.videoUrl;
  const hasScheme =
    !isRichTextEmpty(schemeText) ||
    Boolean(schemePdfUrl) ||
    Boolean(question.paperMarkSchemeUrl);
  const letters = mcqAnswerLetters(question.options.length, isMcq);

  const hasAnswerBar = isMcq && Boolean(onSelectAnswer);
  const badgeClass =
    "rounded bg-primary-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary";

  const cleanPrompt = stripMaximumMark(question.prompt);
  const cleanBody = question.body ? stripMaximumMark(question.body) : null;

  const questionContent = (
    <>
      <ContentBlock
        htmlOrText={cleanPrompt}
        contentMode={contentMode}
        className="w-full max-w-none text-base leading-relaxed text-foreground"
      />
      {cleanBody ? (
        <ContentBlock
          htmlOrText={cleanBody}
          contentMode={contentMode}
          className="mt-2 w-full max-w-none text-base leading-relaxed text-foreground"
        />
      ) : null}

      {question.diagramUrl ? (
        <div className="mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={question.diagramUrl}
            alt={`Diagram for ${qLabel}`}
            className="mx-auto max-h-[28rem] w-auto max-w-full object-contain"
          />
        </div>
      ) : null}

      {isMcq && hasOptionList ? (
        <ul className="mt-6 space-y-3.5 pl-1 text-base text-foreground sm:pl-4">
          {filledOptions.map(({ opt, index }) => (
            <li key={`${question.id}-opt-${index}`} className="flex items-center gap-x-4 sm:gap-x-5">
              <span className="w-5 shrink-0 self-center text-base leading-none">
                {STUDY_QUESTION_LETTERS[index] ?? index + 1}.
              </span>
              {contentMode === "rich" ? (
                <RichTextContent html={opt} inline className="min-w-0 flex-1 text-base" />
              ) : (
                <span className="min-w-0 text-base leading-relaxed">{opt}</span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );

  return (
    <section
      id={`${idPrefix}-${question.id}`}
      className="scroll-mt-28"
      data-q-num={question.displayNumber}
      data-pe-q={dataAttr === "pe-q" ? true : undefined}
      data-pp-q={dataAttr === "pp-q" ? true : undefined}
    >
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-foreground">{qLabel}</h2>
        <div className="flex items-center gap-1.5 text-muted-foreground">
          {solutionsUnlocked && question.isCorrect != null ? (
            question.isCorrect ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-green)]">
                <CheckCircle2 className="h-4 w-4" /> Correct
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-accent">
                <XCircle className="h-4 w-4" /> Incorrect
              </span>
            )
          ) : (
            <>
              <ThumbsUp className="h-3.5 w-3.5" />
              <ThumbsDown className="h-3.5 w-3.5" />
            </>
          )}
        </div>
      </div>

      {/* Card = 1088px (max-w-[71rem] − px-6). Text column = 1088px − 2px border − 13.5rem (216px) aside − 2×24px padding = 822px.
          The admin question editor is sized to the same width; keep them in sync. */}
      <div className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_6px_28px_-10px_rgba(15,23,42,0.14)] lg:min-h-[15.5rem] lg:grid-cols-[minmax(0,1fr)_13.5rem]">
        <article
          className="flex min-w-0 flex-col select-none no-copy-question"
          onCopy={(e) => e.preventDefault()}
          onCut={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <header className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2.5 border-b border-border/70 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3 sm:px-6">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {question.calculatorAllowed === true ? (
                <span className={badgeClass}>Calculator</span>
              ) : question.calculatorAllowed === false ? (
                <span className={badgeClass}>No calculator</span>
              ) : null}
              {question.paper ? (
                <span className={cn(badgeClass, "bg-muted text-muted-foreground")}>
                  {question.paperLabel?.trim() || paperDisplayLabel(question.paper)}
                  {isMcq ? " · MCQ" : ""}
                </span>
              ) : isMcq ? (
                <span className={cn(badgeClass, "bg-muted text-muted-foreground")}>MCQ</span>
              ) : null}
              {isMcq && question.marks != null && question.marks > 0 ? (
                <span className={cn(badgeClass, "bg-muted text-foreground")}>[{question.marks}]</span>
              ) : null}
            </div>
            <div className="justify-self-center">
              {question.difficulty ? (
                <DifficultyDots difficulty={String(question.difficulty)} size="sm" />
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="justify-self-end rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-primary"
              aria-label={`Expand ${qLabel}`}
            >
              <Expand className="h-4 w-4" />
            </button>
          </header>

          <div
            className="qb-question-font flex-1 select-none no-copy-question px-4 py-5 sm:px-6 sm:py-6"
            onCopy={(e) => e.preventDefault()}
            onCut={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
          >
            {questionContent}
          </div>

          {hasAnswerBar ? (
            <div className="flex flex-col gap-3 border-t border-border/70 px-4 py-4 sm:flex-row sm:items-center sm:gap-5 sm:px-6">
              <p className="shrink-0 text-sm text-muted-foreground">Choose an answer</p>
              <div
                className="grid min-w-0 flex-1 gap-2 sm:gap-3"
                style={{ gridTemplateColumns: `repeat(${letters.length}, minmax(0, 1fr))` }}
              >
                {letters.map((letter) => {
                  const isSelected = selected === letter;
                  const isCorrectChoice = correctAnswer ? letter === correctAnswer : false;
                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={saving || answerDisabled || (examMode && solutionsUnlocked)}
                      onClick={() => onSelectAnswer?.(letter)}
                      className={cn(
                        "relative flex h-11 items-center justify-center rounded-lg border text-sm font-semibold transition disabled:cursor-not-allowed",
                        !answered &&
                          "border-border bg-card text-foreground hover:border-primary hover:bg-primary-muted/60 hover:text-primary",
                        answered && "border-border bg-card text-foreground",
                        answered &&
                          solutionsUnlocked &&
                          isCorrectChoice &&
                          "border-accent-green bg-[#ecfdf3] text-accent-green",
                        answered &&
                          solutionsUnlocked &&
                          isSelected &&
                          !correct &&
                          "border-accent bg-accent/10 text-accent",
                        answered &&
                          solutionsUnlocked &&
                          !isSelected &&
                          !isCorrectChoice &&
                          "opacity-50",
                        answered &&
                          !solutionsUnlocked &&
                          isSelected &&
                          "border-primary bg-primary-muted text-primary"
                      )}
                    >
                      {letter}
                      {answered && solutionsUnlocked && isCorrectChoice ? (
                        <CheckCircle2 className="absolute right-2 h-4 w-4" />
                      ) : null}
                      {answered && solutionsUnlocked && isSelected && !correct ? (
                        <XCircle className="absolute right-2 h-4 w-4" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {footer ? (
            <div className="border-t border-border/70 px-4 py-4 sm:px-6">{footer}</div>
          ) : null}
        </article>

        <aside className="flex min-w-0 flex-col gap-3 border-t border-border/70 px-4 py-3.5 lg:gap-2 lg:border-l lg:border-t-0 lg:px-3.5 lg:pb-4 lg:pt-2">
          <div className="order-2 flex flex-wrap items-center justify-between gap-2 lg:order-none lg:mb-1 lg:justify-center lg:border-b lg:border-border/50 lg:pb-2">
            <div className="flex items-center divide-x divide-border">
              <button
                type="button"
                className="px-4 py-1.5 text-muted-foreground transition hover:text-primary"
                aria-label="Bookmark"
              >
                <Bookmark className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleComplete}
                className={cn(
                  "px-4 py-1.5 transition",
                  isCompleted ? "text-accent-green" : "text-muted-foreground hover:text-accent-green"
                )}
                aria-label={isCompleted ? "Mark incomplete" : "Mark complete"}
                aria-pressed={isCompleted}
              >
                {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <Check className="h-4 w-4" />}
              </button>
            </div>
            {question.paperMarkSchemeUrl ? (
              <a
                href={question.paperMarkSchemeUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(SIDE_LINK_CLASS, "lg:hidden")}
              >
                Mark scheme file <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            ) : null}
          </div>

          <div className="order-1 grid grid-cols-1 gap-2 sm:grid-cols-3 lg:order-none lg:flex lg:flex-col">
            <button
              type="button"
              className={SIDE_ACTION_CLASS}
              onClick={() => setModal("scheme")}
              disabled={!hasScheme || !solutionsUnlocked}
            >
              <FileText className="h-4 w-4 shrink-0" />
              Mark Scheme
            </button>
            <button
              type="button"
              className={SIDE_ACTION_CLASS}
              onClick={() => setModal("video")}
              disabled={!videoUrl || !solutionsUnlocked}
            >
              <PlayCircle className="h-4 w-4 shrink-0" />
              Video Solutions
              {videoUrl ? (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-card px-1 text-[11px] font-semibold text-primary">
                  1
                </span>
              ) : null}
            </button>
            <button
              type="button"
              className={SIDE_ACTION_CLASS}
              onClick={() => setModal("notes")}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              Notes
              {hasNotes ? (
                <span className="ml-auto flex h-2 w-2 rounded-full bg-primary" title="Notes available" />
              ) : null}
            </button>
          </div>

          {question.paperMarkSchemeUrl ? (
            <div className="hidden lg:mt-auto lg:flex lg:flex-col lg:pt-4">
              <a
                href={question.paperMarkSchemeUrl}
                target="_blank"
                rel="noreferrer"
                className={SIDE_LINK_CLASS}
              >
                Mark scheme file <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          ) : null}
          {examMode && !solutionsUnlocked ? (
            <p className="order-3 w-full px-1 text-xs font-medium text-muted-foreground lg:order-none lg:px-3">
              Locked until exam submission
            </p>
          ) : null}
        </aside>
      </div>

      <AdminModal
        open={expanded}
        title={qLabel}
        onClose={() => setExpanded(false)}
        className="sm:max-w-5xl"
      >
        <div
          className="qb-question-font select-none no-copy-question"
          onCopy={(e) => e.preventDefault()}
          onCut={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {questionContent}
        </div>
      </AdminModal>

      <AdminModal
        open={modal === "scheme"}
        title="Mark Scheme"
        description={`${qLabel} · Official solution guidance`}
        onClose={() => setModal(null)}
        className={schemePdfUrl && showSchemePdf ? "sm:max-w-4xl" : "sm:max-w-2xl"}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            {question.paperMarkSchemeUrl ? (
              <a
                href={question.paperMarkSchemeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                Open paper mark scheme PDF <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">
                Official mark scheme for this question
              </span>
            )}
            <Button type="button" variant="outline" onClick={() => setModal(null)}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Attached PDF Mark Scheme Document */}
          {schemePdfUrl ? (
            <div className="space-y-3 rounded-2xl border border-primary/25 bg-primary/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      Mark Scheme &amp; Solution (PDF)
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Official mark scheme document attached to this question
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSchemePdf((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm hover:bg-muted"
                  >
                    <Eye className="h-3.5 w-3.5 text-primary" />
                    <span>{showSchemePdf ? "Hide Preview" : "Preview PDF"}</span>
                  </button>
                  <a
                    href={getInlinePdfUrl(schemePdfUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Fullscreen</span>
                  </a>
                </div>
              </div>

              {showSchemePdf ? (
                <div className="overflow-hidden rounded-xl border border-border bg-background shadow-inner">
                  <iframe
                    src={`${getInlinePdfUrl(schemePdfUrl)}#view=FitH`}
                    title="Mark Scheme PDF"
                    className="h-[min(65vh,550px)] w-full border-0 bg-white"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Written Solution / Marking Notes text/images */}
          {!isRichTextEmpty(schemeText) ? (
            <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-4 text-base leading-relaxed text-foreground">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
                <FileText className="h-3.5 w-3.5" />
                Worked Solution &amp; Marking Notes
              </div>
              <div className="qb-question-font">
                {contentMode === "rich" ? (
                  <RichTextContent html={schemeText} />
                ) : (
                  <p className="whitespace-pre-wrap">{schemeText}</p>
                )}
              </div>
            </div>
          ) : null}

          {!schemePdfUrl && isRichTextEmpty(schemeText) ? (
            <p className="text-sm text-muted-foreground">
              No per-question mark scheme text or PDF. Use the paper mark scheme file if available.
            </p>
          ) : null}

          {correctAnswer ? (
            <p className="text-xs text-muted-foreground">
              Correct answer:{" "}
              <span className="font-semibold text-foreground">{correctAnswer}</span>
            </p>
          ) : null}
        </div>
      </AdminModal>

      <AdminModal
        open={modal === "video"}
        title="Video Solution"
        description={`${qLabel} · Short worked explanation`}
        onClose={() => setModal(null)}
        className="sm:max-w-3xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            {videoUrl ? (
              <a
                href={videoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                Open in new tab <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <span />
            )}
            <Button type="button" variant="outline" onClick={() => setModal(null)}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-lg bg-primary-muted px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
            <PlayCircle className="h-3.5 w-3.5" />
            1 video available
          </div>
          {videoUrl ? <VideoEmbed key={videoUrl} url={videoUrl} /> : null}
        </div>
      </AdminModal>

      <AdminModal
        open={modal === "notes"}
        title="Question Notes"
        description={`${qLabel} · Official revision & solution guidance`}
        onClose={() => setModal(null)}
        className={notesPdfUrl && showNotesPdf ? "sm:max-w-4xl" : "sm:max-w-2xl"}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Official notes provided for this question
            </span>
            <Button type="button" variant="outline" onClick={() => setModal(null)}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Attached PDF Notes Document */}
          {notesPdfUrl ? (
            <div className="space-y-3 rounded-2xl border border-primary/25 bg-primary/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      Revision &amp; Solution Notes (PDF)
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Official document attached to this question
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNotesPdf((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm hover:bg-muted"
                  >
                    <Eye className="h-3.5 w-3.5 text-primary" />
                    <span>{showNotesPdf ? "Hide Preview" : "Preview PDF"}</span>
                  </button>
                  <a
                    href={getInlinePdfUrl(notesPdfUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Fullscreen</span>
                  </a>
                </div>
              </div>

              {showNotesPdf ? (
                <div className="overflow-hidden rounded-xl border border-border bg-background shadow-inner">
                  <iframe
                    src={`${getInlinePdfUrl(notesPdfUrl)}#view=FitH`}
                    title="Revision Notes PDF"
                    className="h-[min(65vh,550px)] w-full border-0 bg-white"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Written Theory & Revision Notes */}
          {!isRichTextEmpty(notesText) ? (
            <div className="space-y-2 rounded-xl border border-primary/20 bg-primary-muted/20 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
                <BookOpen className="h-3.5 w-3.5" />
                Revision &amp; Solution Notes
              </div>
              <div className="text-sm leading-relaxed text-foreground qb-question-font">
                <RichTextContent html={notesText} />
              </div>
            </div>
          ) : null}

          {!notesPdfUrl && isRichTextEmpty(notesText) ? (
            <div className="rounded-xl border border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              No notes or attached PDF document provided for this question.
            </div>
          ) : null}
        </div>
      </AdminModal>
    </section>
  );
}
