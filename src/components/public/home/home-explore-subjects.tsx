"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ClipboardList,
  FileText,
  HelpCircle,
} from "lucide-react";
import { ROUTES } from "@/constants";
import {
  useKeyConceptLessons,
  usePastPaperArchive,
  usePracticeExamTemplates,
  useQbProgram,
  useSubjectsMenu,
} from "@/hooks";
import { cn } from "@/utils";

type ResourceTab = "key-concepts" | "questionbank" | "past-papers" | "practice-exams";

const RESOURCE_CARDS: Array<{
  id: ResourceTab;
  title: string;
  desc: string;
  border: string;
  tint: string;
  lightInk?: boolean;
  icon: typeof BookOpen;
}> = [
  {
    id: "key-concepts",
    title: "Key Concepts",
    desc: "Video lessons, PDFs & chapter notes",
    border: "#FF5A4E",
    tint: "#FFE9E7",
    icon: BookOpen,
  },
  {
    id: "questionbank",
    title: "Question Bank",
    desc: "Topical practice questions & mark schemes",
    border: "#6C4CF5",
    tint: "#EEEAFE",
    lightInk: true,
    icon: HelpCircle,
  },
  {
    id: "past-papers",
    title: "Past Papers",
    desc: "Official past exam papers by year & session",
    border: "#00A88F",
    tint: "#DDF5F0",
    lightInk: true,
    icon: FileText,
  },
  {
    id: "practice-exams",
    title: "Practice Exams",
    desc: "Topical, chapter-wise & full mock tests",
    border: "#FFB020",
    tint: "#FFF3D9",
    icon: ClipboardList,
  },
];

export function HomeExploreSubjects() {
  const { data: menu = [] } = useSubjectsMenu();

  const [catId, setCatId] = useState("");
  const [subId, setSubId] = useState("");
  const [progId, setProgId] = useState("");
  const [activeRes, setActiveRes] = useState<ResourceTab>("key-concepts");

  const effectiveCatId = catId || menu[0]?.id || "";
  const activeCat = useMemo(
    () => menu.find((c) => c.id === effectiveCatId) ?? menu[0],
    [menu, effectiveCatId]
  );

  const subjects = useMemo(() => activeCat?.subjects ?? [], [activeCat]);
  const effectiveSubId = subId || subjects[0]?.id || "";
  const activeSub = useMemo(
    () => subjects.find((s) => s.id === effectiveSubId) ?? subjects[0],
    [subjects, effectiveSubId]
  );

  const programs = useMemo(() => activeSub?.programs ?? [], [activeSub]);
  const effectiveProgId = progId || programs[0]?.id || "";
  const activeProg = useMemo(
    () => programs.find((p) => p.id === effectiveProgId) ?? programs[0],
    [programs, effectiveProgId]
  );

  const programSlug = activeProg?.slug ?? "";

  const { data: kcData } = useKeyConceptLessons(programSlug);
  const { data: qbData } = useQbProgram(programSlug);
  const { data: ppData } = usePastPaperArchive(programSlug);
  const { data: peData } = usePracticeExamTemplates(programSlug);

  const kcCount = kcData?.lessons?.length ?? 0;
  const qbCount = useMemo(
    () =>
      (qbData?.qbTopics ?? []).reduce(
        (sum, t) =>
          sum + t.subtopics.reduce((s2, st) => s2 + (st._count?.questions ?? 0), 0),
        0
      ),
    [qbData]
  );
  const ppCount =
    ppData?.papers?.length ??
    ppData?.years?.reduce((sum, y) => sum + y.papers.length, 0) ??
    0;
  const peCount = peData?.templates?.length ?? 0;

  const counts: Record<ResourceTab, number> = {
    "key-concepts": kcCount,
    questionbank: qbCount,
    "past-papers": ppCount,
    "practice-exams": peCount,
  };

  const activeCard = RESOURCE_CARDS.find((c) => c.id === activeRes) ?? RESOURCE_CARDS[0]!;

  const resourceHref = (tab: ResourceTab) => {
    if (!programSlug) return ROUTES.courses;
    return ROUTES.subjectResource(programSlug, tab);
  };

  return (
    <section id="curricula" className="bg-white py-16 md:py-20">
      <div className="mx-auto max-w-[1280px] px-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="mb-1.5 flex flex-wrap items-center gap-2.5 text-base font-bold text-[#D93A2E]">
              <span>{activeCat?.name ?? "Curriculum"}</span>
              {activeSub ? (
                <span className="rounded-full bg-[#F3F1FB] px-2.5 py-0.5 text-xs font-bold text-[#14132B]">
                  {activeSub.name}
                </span>
              ) : null}
            </p>
            <h2 className="text-[clamp(40px,5.5vw,68px)] font-extrabold leading-none tracking-[-0.025em] text-[#14132B]">
              {activeProg?.name ?? activeSub?.name ?? "Explore Subjects"}
            </h2>
            <p className="mt-2.5 text-base text-[#4A4866]">
              Pick a curriculum, subject and program below to jump straight into study resources.
            </p>
          </div>

          {programSlug ? (
            <div className="flex flex-wrap items-center gap-3 rounded-[22px] bg-[#F3F1FB] p-2.5 pl-4">
              <div>
                <div className="text-lg font-extrabold leading-tight text-[#14132B]">
                  {activeProg?.name}
                </div>
                <small className="block text-xs font-semibold text-[#5E5C78]">
                  All 4 study resources available
                </small>
              </div>
              <Link
                href={resourceHref(activeRes)}
                className="inline-flex items-center gap-2 rounded-full bg-[#14132B] px-5 py-3 text-sm font-bold text-white no-underline transition hover:bg-[#2a2850]"
              >
                Open {activeCard.title}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          ) : null}
        </div>

        {/* 3 Pickers */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="homeCurSelect"
              className="mb-2 block text-sm font-semibold text-[#4A4866]"
            >
              Curriculum
            </label>
            <div className="relative">
              <select
                id="homeCurSelect"
                value={effectiveCatId}
                onChange={(e) => {
                  setCatId(e.target.value);
                  setSubId("");
                  setProgId("");
                }}
                className="h-[54px] w-full cursor-pointer appearance-none rounded-[12px] border-2 border-[#14132B] bg-white pl-[18px] pr-11 text-[17px] font-semibold text-[#14132B] outline-none focus:ring-2 focus:ring-[#6C4CF5]/30"
              >
                {menu.length === 0 ? <option value="">Loading curricula…</option> : null}
                {menu.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[3] text-[#14132B]"
                aria-hidden
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="homeSubSelect"
              className="mb-2 block text-sm font-semibold text-[#4A4866]"
            >
              Subject
            </label>
            <div className="relative">
              <select
                id="homeSubSelect"
                value={effectiveSubId}
                onChange={(e) => {
                  setSubId(e.target.value);
                  setProgId("");
                }}
                className="h-[54px] w-full cursor-pointer appearance-none rounded-[12px] border-2 border-[#14132B] bg-white pl-[18px] pr-11 text-[17px] font-semibold text-[#14132B] outline-none focus:ring-2 focus:ring-[#6C4CF5]/30"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[3] text-[#14132B]"
                aria-hidden
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="homeProgSelect"
              className="mb-2 block text-sm font-semibold text-[#4A4866]"
            >
              Level / Program
            </label>
            <div className="relative">
              <select
                id="homeProgSelect"
                value={effectiveProgId}
                onChange={(e) => setProgId(e.target.value)}
                className="h-[54px] w-full cursor-pointer appearance-none rounded-[12px] border-2 border-[#14132B] bg-white pl-[18px] pr-11 text-[17px] font-semibold text-[#14132B] outline-none focus:ring-2 focus:ring-[#6C4CF5]/30"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[3] text-[#14132B]"
                aria-hidden
              />
            </div>
          </div>
        </div>

        {/* 4 Resource Cards */}
        <div
          role="tablist"
          aria-label="Study resources"
          className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {RESOURCE_CARDS.map((card) => {
            const Icon = card.icon;
            const selected = activeRes === card.id;
            const count = counts[card.id];
            return (
              <button
                key={card.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveRes(card.id)}
                style={{
                  backgroundColor: selected ? card.border : card.tint,
                  borderColor: selected ? "#14132B" : card.border,
                }}
                className={cn(
                  "relative flex min-h-[172px] cursor-pointer flex-col justify-start rounded-[20px] border-[3px] p-6 text-left transition duration-150 hover:-translate-y-0.5",
                  selected && "-translate-y-0.5 shadow-[0_7px_0_#14132B]",
                  selected && card.lightInk ? "text-white" : "text-[#14132B]"
                )}
              >
                <span className="absolute left-5 top-5">
                  <Icon className="h-7 w-7" aria-hidden />
                </span>
                <span className="absolute right-5 top-3 text-[48px] font-extrabold leading-none">
                  {count}
                </span>
                <h3 className="mt-14 text-[24px] font-extrabold leading-tight">
                  {card.title}
                </h3>
                <p
                  className={cn(
                    "mt-1.5 text-sm font-medium",
                    selected && card.lightInk ? "text-white/90" : "text-[#4A4866]"
                  )}
                >
                  {card.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Panel Preview */}
        <div
          role="tabpanel"
          style={{
            borderTopColor: activeCard.border,
            backgroundColor: activeCard.tint,
          }}
          className="mt-8 rounded-[30px] border-t-[10px] p-6 sm:p-9"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h3 className="text-[clamp(26px,3vw,36px)] font-extrabold text-[#14132B]">
                {activeCard.title} — {activeProg?.name ?? "Subject"}
              </h3>
              <p className="mt-1 text-base text-[#4A4866]">
                {counts[activeRes]} item{counts[activeRes] === 1 ? "" : "s"} ready in{" "}
                {activeProg?.name ?? "this program"}.
              </p>
            </div>
            <Link
              href={resourceHref(activeRes)}
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#14132B] bg-[#14132B] px-5 py-2.5 text-sm font-bold text-white no-underline transition hover:bg-[#2a2850]"
            >
              Open {activeCard.title}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
