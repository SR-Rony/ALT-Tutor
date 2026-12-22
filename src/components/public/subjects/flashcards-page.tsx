"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Layers, Lock } from "lucide-react";
import { GoldUnlockModal } from "@/components/public/questionbank/gold-unlock-modal";
import { PageLoader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants";
import { useFlashcardDecks } from "@/hooks";
import { normalizeAccessBadge, tierBadgeClass, tierLabel } from "@/lib/access-tier";
import type { ApiError } from "@/types";
import type { FlashcardDeck } from "@/types/flashcard.types";
import { cn } from "@/utils";
import { ResourceGridSkeleton } from "./resource-grid-skeleton";
import { ResourceHero, SubjectBreadcrumbNav, useSubjectBreadcrumbs } from "./";
import { useProgramContext } from "./use-program-context";

type Props = { programSlug: string };

export function FlashcardsPage({ programSlug }: Props) {
  const { programName, isLoading: menuLoading } = useProgramContext(programSlug);
  const { data, isLoading, isFetching, error, refetch } = useFlashcardDecks(programSlug);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [unlockTarget, setUnlockTarget] = useState<{
    title: string;
    requiredTier: string;
  }>({ title: "", requiredTier: "GOLD" });

  const decks = useMemo(() => data?.decks ?? [], [data?.decks]);

  const sections = useMemo(() => {
    const map = new Map<
      string,
      { id: string; chapterTitle: string; topicTitle: string; decks: FlashcardDeck[] }
    >();
    for (const deck of decks) {
      const topic = deck.topic;
      const key = topic?.id ?? "other";
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          chapterTitle: topic
            ? `Chapter ${topic.number}: ${topic.title}`
            : "Decks",
          topicTitle: topic?.title ?? "Flashcards",
          decks: [],
        });
      }
      map.get(key)!.decks.push(deck);
    }
    return Array.from(map.values());
  }, [decks]);

  const breadcrumbs = useSubjectBreadcrumbs({
    programSlug,
    resourceSlug: "flashcards",
    resourceLabel: "Flashcards",
    resourceHref: ROUTES.subjectResource(programSlug, "flashcards"),
  });

  const openUnlock = (deck: FlashcardDeck) => {
    setUnlockTarget({
      title: deck.title,
      requiredTier: String(deck.accessTier ?? "GOLD"),
    });
    setUnlockOpen(true);
  };

  if (menuLoading && isLoading) {
    return <PageLoader label="Loading flashcards..." />;
  }

  return (
    <div className="bg-background pb-16">
      <ResourceHero
        programSlug={programSlug}
        title={`${programName} Flashcards`}
        description="Flip cards to recall formulas and facts — know / don’t know, no exam timer."
        icon={<Layers className="h-7 w-7 text-primary" aria-hidden />}
        breadcrumbs={<SubjectBreadcrumbNav items={breadcrumbs} />}
      />

      <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 md:px-6 md:py-14">
        {isFetching ? (
          <p className="text-sm text-muted-foreground" role="status">
            Refreshing decks…
          </p>
        ) : null}

        {error ? (
          <p className="text-sm text-accent">
            {(error as unknown as ApiError)?.message || "Failed to load decks"}
          </p>
        ) : null}

        {isLoading ? (
          <ResourceGridSkeleton count={4} columns="4" />
        ) : sections.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No flashcard decks published yet for this program.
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

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {section.decks.map((deck) => {
                  const locked = Boolean(deck.locked);
                  const badge = normalizeAccessBadge(deck.accessTier);
                  const href = ROUTES.subjectFlashcardDeck(programSlug, deck.slug);
                  const known = deck.progress?.known ?? 0;
                  const reviewed = deck.progress?.reviewed ?? 0;

                  const cardBody = (
                    <>
                      <div className="flex min-w-0 flex-1 items-center gap-3.5">
                        <span
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition",
                            locked
                              ? "bg-[#fef3c7] text-[#92400e] group-hover:bg-[#d4a017] group-hover:text-white"
                              : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white"
                          )}
                        >
                          {locked ? (
                            <Lock className="h-5 w-5" aria-hidden />
                          ) : (
                            <Layers className="h-5 w-5" aria-hidden />
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="truncate text-base font-bold text-foreground group-hover:text-primary">
                              {deck.title}
                            </h3>
                            <span
                              className={cn(
                                "inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase text-white",
                                tierBadgeClass(badge)
                              )}
                            >
                              {badge !== "FREE" ? (
                                <Lock className="h-2.5 w-2.5" aria-hidden />
                              ) : null}
                              {tierLabel(badge)}
                            </span>
                          </div>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            <span>
                              {deck.cardCount} card{deck.cardCount === 1 ? "" : "s"}
                            </span>
                            {reviewed > 0 ? (
                              <>
                                <span>·</span>
                                <span>
                                  {known}/{deck.cardCount} known
                                </span>
                              </>
                            ) : null}
                          </p>
                        </div>
                      </div>

                      <ChevronRight
                        className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                        aria-hidden
                      />
                    </>
                  );

                  const cardClass = cn(
                    "group flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 text-left shadow-sm transition hover:border-primary/40 hover:bg-primary/[0.02] hover:shadow-md",
                    locked && "hover:border-[#d4a017]/60 hover:bg-[#fffbeb]/40"
                  );

                  return locked ? (
                    <button
                      key={deck.id}
                      type="button"
                      onClick={() => openUnlock(deck)}
                      className={cardClass}
                    >
                      {cardBody}
                    </button>
                  ) : (
                    <Link key={deck.id} href={href} className={cardClass}>
                      {cardBody}
                    </Link>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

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
          returnPath={`${ROUTES.subjectResource(programSlug, "flashcards")}?unlocked=1`}
        />
      ) : null}
    </div>
  );
}
