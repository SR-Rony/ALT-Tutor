"use client";

import Link from "next/link";
import { BookOpen, CheckCircle2, ChevronRight, Lock, Timer, Unlock } from "lucide-react";
import { normalizeAccessBadge, tierBadgeClass, tierLabel } from "@/lib/access-tier";
import { formatMoney, formatShortDate } from "@/lib/format";
import { richTextToPlain } from "@/lib/rich-text";
import { studySetPrice, studySetRegularPrice } from "@/lib/study-set-pricing";
import type { QbSubtopic } from "@/types/qb.types";
import { cn } from "@/utils";

/** "1. Algebra" / "Topic 1: Algebra" → "Algebra" for display. */
export function topicDisplayTitle(title: string): string {
  const plain = richTextToPlain(title) || title;
  return (
    plain
      .replace(/^\s*topic\s*\d+\s*[.:)\-–—]\s*/i, "")
      .replace(/^\s*\d+(?:\.\d+)?\s*[.:)\-–—]\s*/, "")
      .trim() || plain
  );
}

/** Strip leading "1.1 " / "A.1 - " so we can re-apply the serial consistently. */
export function studySetBaseTitle(title: string): string {
  const plain = richTextToPlain(title) || title;
  return (
    plain
      .replace(/^\s*\d+(\.\d+)?\s*[.:)\-–—]?\s*/, "")
      .replace(/^\s*[A-Za-z]\.\d+\s*[-–—]\s*/, "")
      .trim() || plain
  );
}

export function StudySetCard({
  sub,
  serial,
  locked,
  onUnlock,
  onOpenStudy,
  examHref,
}: {
  sub: QbSubtopic;
  serial: string;
  locked: boolean;
  onUnlock: () => void;
  onOpenStudy: () => void;
  /** Optional shortcut into the timed exam for this set (shown when unlocked). */
  examHref?: string;
}) {
  const badge = normalizeAccessBadge(sub.badge);
  const isPaid = badge !== "FREE";
  const price = isPaid ? studySetPrice(sub) : null;
  const regularPrice = isPaid ? studySetRegularPrice(sub) : null;
  const questionCount = sub._count?.questions ?? 0;
  const customDescription = richTextToPlain(sub.description ?? "");
  const displayTitle = `${serial} ${studySetBaseTitle(sub.title)}`;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => {
        if (locked) {
          onUnlock();
          return;
        }
        onOpenStudy();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (locked) {
            onUnlock();
            return;
          }
          onOpenStudy();
        }
      }}
      className={cn(
        "group relative flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 text-left shadow-sm transition hover:border-primary/40 hover:bg-primary/[0.02] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        locked && price != null && "hover:border-[#d4a017]/60 hover:bg-[#fffbeb]/40"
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
          {locked ? <Lock className="h-5 w-5" aria-hidden /> : <BookOpen className="h-5 w-5" aria-hidden />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-base font-bold text-foreground group-hover:text-primary">
              {displayTitle}
            </h3>
            {isPaid ? (
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white",
                  tierBadgeClass(badge)
                )}
              >
                {locked ? <Lock className="h-2.5 w-2.5" aria-hidden /> : <Unlock className="h-2.5 w-2.5" aria-hidden />}
                {tierLabel(badge)}
              </span>
            ) : null}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" aria-hidden />
              {customDescription || `${questionCount} question${questionCount === 1 ? "" : "s"}`}
            </span>

            {isPaid && sub.purchased && !locked ? (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#067647]">
                  <CheckCircle2 className="h-3 w-3" aria-hidden />
                  Unlocked
                  {sub.accessExpiresAt ? ` until ${formatShortDate(sub.accessExpiresAt)}` : ""}
                </span>
              </>
            ) : null}

            {isPaid && locked && price != null ? (
              <>
                <span>·</span>
                <span className="inline-flex items-baseline gap-1.5 font-bold text-foreground">
                  <span>{formatMoney(price)}</span>
                  {regularPrice != null ? (
                    <span className="text-[11px] font-normal text-muted-foreground line-through">
                      {formatMoney(regularPrice)}
                    </span>
                  ) : null}
                </span>
              </>
            ) : null}

            {examHref && !locked ? (
              <>
                <span>·</span>
                <Link
                  href={examHref}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <Timer className="h-3 w-3" aria-hidden />
                  Timed exam
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
    </article>
  );
}
