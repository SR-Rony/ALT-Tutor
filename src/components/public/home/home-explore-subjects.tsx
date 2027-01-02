"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { ROUTES } from "@/constants";
import { useSubjectsMenu } from "@/hooks";
import { cn } from "@/utils";
import { baseOf, classesOf } from "./course-filter-utils";

type FlatProgram = {
  id: string;
  catId: string;
  catName: string;
  subId: string;
  syllabus: string;
  classes: string[];
  progName: string;
  baseSubject: string;
  progSlug: string;
  href: string;
  resourceCount: number;
};

const ROW_COUNT = 4;

export function HomeExploreSubjects() {
  const { data: menu = [], isLoading } = useSubjectsMenu();

  const [cur, setCur] = useState("");
  const [lvl, setLvl] = useState("");
  const [cls, setCls] = useState("");
  const [sub, setSub] = useState("");
  const [showAll, setShowAll] = useState(false);

  const allPrograms = useMemo<FlatProgram[]>(() => {
    const list: FlatProgram[] = [];
    for (const cat of menu) {
      for (const s of cat.subjects) {
        const classes = classesOf(s.name);
        for (const prog of s.programs) {
          list.push({
            id: prog.id,
            catId: cat.id,
            catName: cat.name,
            subId: s.id,
            syllabus: s.name,
            classes,
            progName: prog.name,
            baseSubject: baseOf(prog.name),
            progSlug: prog.slug,
            href: ROUTES.subjectQuestionbank(prog.slug),
            resourceCount: prog.resources?.length ?? 4,
          });
        }
      }
    }
    return list;
  }, [menu]);

  // Cascading dropdown options matching lms.html's finder()
  const {
    curOptions,
    lvlOptions,
    clsOptions,
    subOptions,
    filteredPrograms,
    effectiveCur,
    effectiveLvl,
    effectiveCls,
    effectiveSub,
  } = useMemo(() => {
    let left = allPrograms;

    const curMap = new Map<string, string>();
    for (const p of left) curMap.set(p.catId, p.catName);
    const curOpts = Array.from(curMap.entries()).map(([value, label]) => ({
      value,
      label,
    }));
    const eCur = curOpts.some((o) => o.value === cur) ? cur : "";
    if (eCur) left = left.filter((p) => p.catId === eCur);

    const lvlSet = new Set<string>();
    for (const p of left) lvlSet.add(p.syllabus);
    const lvlOpts = Array.from(lvlSet).map((v) => ({ value: v, label: v }));
    const eLvl = lvlOpts.some((o) => o.value === lvl) ? lvl : "";
    if (eLvl) left = left.filter((p) => p.syllabus === eLvl);

    const clsSet = new Set<string>();
    for (const p of left) {
      for (const c of p.classes) clsSet.add(c);
    }
    const clsOpts = Array.from(clsSet)
      .sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))
      .map((v) => ({ value: v, label: v }));
    const eCls = clsOpts.some((o) => o.value === cls) ? cls : "";
    if (eCls) left = left.filter((p) => p.classes.includes(eCls));

    const baseSet = new Set<string>();
    for (const p of left) baseSet.add(p.baseSubject);
    const subOpts = Array.from(baseSet).map((base) => {
      const fullNames = new Set(
        left.filter((p) => p.baseSubject === base).map((p) => p.progName)
      );
      return {
        value: base,
        label: fullNames.size === 1 ? Array.from(fullNames)[0]! : base,
      };
    });
    const eSub = subOpts.some((o) => o.value === sub) ? sub : "";
    if (eSub) left = left.filter((p) => p.baseSubject === eSub);

    return {
      curOptions: curOpts,
      lvlOptions: lvlOpts,
      clsOptions: clsOpts,
      subOptions: subOpts,
      filteredPrograms: left,
      effectiveCur: eCur,
      effectiveLvl: eLvl,
      effectiveCls: eCls,
      effectiveSub: eSub,
    };
  }, [allPrograms, cur, lvl, cls, sub]);

  const hasFilter = Boolean(effectiveCur || effectiveLvl || effectiveCls || effectiveSub);
  const oneRowMode = !showAll && !hasFilter;
  const visiblePrograms = useMemo(() => {
    if (showAll) return filteredPrograms;
    if (oneRowMode) return filteredPrograms.slice(0, ROW_COUNT);
    return filteredPrograms.slice(0, 8);
  }, [filteredPrograms, showAll, oneRowMode]);

  const scopeParts = useMemo(() => {
    const parts: string[] = [];
    if (effectiveCur) {
      const cName = curOptions.find((o) => o.value === effectiveCur)?.label;
      if (cName) parts.push(cName);
    }
    if (effectiveLvl) parts.push(effectiveLvl);
    if (effectiveCls) parts.push(effectiveCls);
    if (effectiveSub) parts.push(effectiveSub);
    return parts.join(" · ");
  }, [effectiveCur, effectiveLvl, effectiveCls, effectiveSub, curOptions]);

  const resetFilters = () => {
    setCur("");
    setLvl("");
    setCls("");
    setSub("");
    setShowAll(false);
  };

  return (
    <section
      id="curricula"
      className="scroll-mt-[72px] bg-white py-11 sm:py-14 lg:scroll-mt-[84px]"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 2xl:max-w-[1440px] min-[2000px]:max-w-[1680px]">
        {/* Section Heading */}
        <div className="mb-6">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <p className="m-0 flex items-center gap-2 text-[clamp(24px,4vw,36px)] font-bold leading-[1.1] tracking-[-0.03em] text-[#6C4CF5]">
              <span className="inline-grid h-[0.92em] w-[0.92em] shrink-0" aria-hidden>
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-full w-full">
                  <path d="M11.2 6.3C9.1 4.9 6.2 4.3 2.5 4.3a1 1 0 0 0-1 1v12.4a1 1 0 0 0 1 1c3.7 0 6.6.5 8.7 1.9zM12.8 6.3c2.1-1.4 5-2 8.7-2a1 1 0 0 1 1 1v12.4a1 1 0 0 1-1 1c-3.7 0-6.6.5-8.7 1.9z" />
                </svg>
              </span>
              Regular Courses
            </p>
            <h2 className="text-[clamp(24px,4vw,36px)] font-bold leading-[1.1] tracking-[-0.03em] text-[#14132B]">
              Choose your subject
            </h2>
          </div>
          <p className="mt-2.5 text-[16px] text-[#4A4866]">
            Open a subject for its key concepts, question bank, past papers and practice exams.
          </p>
        </div>

        {/* 4 Pickers: Curriculum, Syllabus, Class, Subject */}
        <div className="grid grid-cols-1 gap-4 min-[521px]:grid-cols-2 min-[1001px]:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.3fr)]">
          <div>
            <label
              htmlFor="selCur"
              className="mb-2 block text-[14px] font-semibold text-[#4A4866]"
            >
              Curriculum
            </label>
            <div className="relative">
              <select
                id="selCur"
                value={effectiveCur}
                onChange={(e) => {
                  setCur(e.target.value);
                  setShowAll(false);
                }}
                className="h-[50px] w-full cursor-pointer appearance-none truncate rounded-[12px] border-2 border-[#14132B] bg-white pl-[18px] pr-[46px] text-[16px] font-medium text-[#14132B] outline-none focus-visible:ring-2 focus-visible:ring-[#6C4CF5] min-[521px]:h-[54px]"
              >
                <option value="">All curricula</option>
                {curOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-[18px] top-1/2 h-3.5 w-3.5 -translate-y-1/2 stroke-[3] text-[#14132B]"
                aria-hidden
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="selLvl"
              className="mb-2 block text-[14px] font-semibold text-[#4A4866]"
            >
              Syllabus
            </label>
            <div className="relative">
              <select
                id="selLvl"
                value={effectiveLvl}
                onChange={(e) => {
                  setLvl(e.target.value);
                  setShowAll(false);
                }}
                className="h-[50px] w-full cursor-pointer appearance-none truncate rounded-[12px] border-2 border-[#14132B] bg-white pl-[18px] pr-[46px] text-[16px] font-medium text-[#14132B] outline-none focus-visible:ring-2 focus-visible:ring-[#6C4CF5] min-[521px]:h-[54px]"
              >
                <option value="">All syllabuses</option>
                {lvlOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-[18px] top-1/2 h-3.5 w-3.5 -translate-y-1/2 stroke-[3] text-[#14132B]"
                aria-hidden
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="selCls"
              className="mb-2 block text-[14px] font-semibold text-[#4A4866]"
            >
              Class
            </label>
            <div className="relative">
              <select
                id="selCls"
                value={effectiveCls}
                onChange={(e) => {
                  setCls(e.target.value);
                  setShowAll(false);
                }}
                className="h-[50px] w-full cursor-pointer appearance-none truncate rounded-[12px] border-2 border-[#14132B] bg-white pl-[18px] pr-[46px] text-[16px] font-medium text-[#14132B] outline-none focus-visible:ring-2 focus-visible:ring-[#6C4CF5] min-[521px]:h-[54px]"
              >
                <option value="">All classes</option>
                {clsOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-[18px] top-1/2 h-3.5 w-3.5 -translate-y-1/2 stroke-[3] text-[#14132B]"
                aria-hidden
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="selSub"
              className="mb-2 block text-[14px] font-semibold text-[#4A4866]"
            >
              Subject
            </label>
            <div className="relative">
              <select
                id="selSub"
                value={effectiveSub}
                onChange={(e) => {
                  setSub(e.target.value);
                  setShowAll(false);
                }}
                className="h-[50px] w-full cursor-pointer appearance-none truncate rounded-[12px] border-2 border-[#14132B] bg-white pl-[18px] pr-[46px] text-[16px] font-medium text-[#14132B] outline-none focus-visible:ring-2 focus-visible:ring-[#6C4CF5] min-[521px]:h-[54px]"
              >
                <option value="">All subjects</option>
                {subOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-[18px] top-1/2 h-3.5 w-3.5 -translate-y-1/2 stroke-[3] text-[#14132B]"
                aria-hidden
              />
            </div>
          </div>
        </div>

        {/* Count Status */}
        <p className="mt-4 text-[14px] text-[#4A4866]" role="status">
          {isLoading ? (
            "Loading subjects…"
          ) : filteredPrograms.length > 0 ? (
            <>
              {filteredPrograms.length} subject
              {filteredPrograms.length === 1 ? "" : "s"}
              {scopeParts ? (
                <>
                  {" "}
                  in <b className="font-bold text-[#14132B]">{scopeParts}</b>
                </>
              ) : null}
            </>
          ) : (
            <>
              No subject matches
              {scopeParts ? (
                <>
                  {" "}
                  in <b className="font-bold text-[#14132B]">{scopeParts}</b>
                </>
              ) : null}
            </>
          )}
          {hasFilter ? (
            <>
              {". "}
              <button
                type="button"
                onClick={resetFilters}
                className="cursor-pointer font-semibold text-[#4B2FCF] underline underline-offset-2 hover:text-[#6C4CF5]"
              >
                Show all subjects
              </button>
            </>
          ) : null}
        </p>

        {/* Subject Cards Grid */}
        {isLoading ? (
          <div className="mt-4 grid grid-cols-1 gap-4 min-[601px]:grid-cols-2 min-[1061px]:grid-cols-4 xl:gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-[290px] animate-pulse rounded-[24px] border-2 border-[#ECEAF5] bg-[#F3F1FB]"
              />
            ))}
          </div>
        ) : visiblePrograms.length > 0 ? (
          <div
            className={cn(
              "mt-4 grid gap-4 xl:gap-6",
              oneRowMode
                ? "max-[1060px]:-mx-4 max-[1060px]:auto-cols-[min(300px,86vw)] max-[1060px]:grid-flow-col max-[1060px]:snap-x max-[1060px]:snap-proximity max-[1060px]:overflow-x-auto max-[1060px]:px-4 max-[1060px]:pb-3 max-[1060px]:pt-1.5 sm:max-[1060px]:-mx-6 sm:max-[1060px]:px-6 min-[1061px]:grid-cols-4 min-[1061px]:auto-rows-fr"
                : "grid-cols-1 min-[601px]:grid-cols-2 min-[1061px]:grid-cols-4 min-[1061px]:auto-rows-fr"
            )}
          >
            {visiblePrograms.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  "group flex flex-col overflow-hidden rounded-[24px] border-2 border-[#14132B] bg-white text-[#14132B] no-underline transition duration-150 hover:-translate-y-[3px] hover:shadow-[0_5px_0_#14132B]",
                  oneRowMode && "max-[1060px]:snap-start"
                )}
              >
                {/* Card Header */}
                <div className="flex min-h-[136px] flex-col items-start gap-1 border-b-2 border-[#14132B] bg-gradient-to-br from-[#7557F7] to-[#4528C4] px-4 py-3.5 text-white min-[601px]:min-h-[142px] xl:px-5 min-[1600px]:min-h-[147px]">
                  <span className="mb-[3px] rounded-full bg-white px-2.5 py-0.5 text-[13px] font-bold text-[#14132B]">
                    Regular course
                  </span>
                  <span className="text-[13px] font-semibold leading-[1.4] text-white/95">
                    {item.catName} · {item.syllabus}
                  </span>
                  <h3 className="m-0 overflow-wrap-anywhere text-[20px] font-bold leading-[1.25] tracking-[-0.02em] text-white min-[1061px]:max-[1200px]:text-[18px] min-[1600px]:text-[22px]">
                    {item.progName}
                  </h3>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col gap-2.5 px-4 pb-3.5 pt-3 xl:px-5 xl:pb-4 xl:pt-3.5">
                  <ul className="m-0 grid list-none grid-cols-2 justify-between gap-x-2 gap-y-1.5 p-0 text-[13px] text-[#4A4866] xl:text-[14px]">
                    <li>✓ Key concepts</li>
                    <li>✓ Question bank</li>
                    <li>✓ Past papers</li>
                    <li>✓ Practice exams</li>
                  </ul>

                  <div className="mt-auto flex flex-wrap items-end justify-between gap-2.5 border-t border-[#ECEAF5] pt-2.5">
                    <div>
                      <small className="block text-[13px] text-[#4A4866]">
                        Full access
                      </small>
                      <div className="text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-[#14132B] tabular-nums">
                        {item.resourceCount || 4} modules
                      </div>
                    </div>
                    <span className="inline-flex items-center justify-center rounded-full bg-[#14132B] px-[18px] py-[9px] text-[15px] font-semibold leading-none text-white transition-colors group-hover:bg-[#2a2850]">
                      Open
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-[24px] border-2 border-dashed border-[#D5D2E6] bg-[#F3F1FB]/50 p-8 text-center">
            <p className="text-[16px] font-semibold text-[#4A4866]">
              No subjects matched your selected filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 inline-flex cursor-pointer items-center justify-center rounded-full border-2 border-[#14132B] bg-white px-5 py-2 text-[14px] font-semibold text-[#14132B] hover:bg-[#F3F1FB]"
            >
              Reset filters
            </button>
          </div>
        )}

        {/* Show All Button */}
        {!showAll && filteredPrograms.length > visiblePrograms.length ? (
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border-2 border-[#14132B] bg-white px-6 text-[15px] font-semibold text-[#14132B] transition-colors hover:bg-[#F3F1FB]"
            >
              Show all {filteredPrograms.length} subjects
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
