"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { ROUTES } from "@/constants";
import { useCourses, useSubjectsMenu } from "@/hooks";
import { cn } from "@/utils";
import { baseOf, classesOf } from "./course-filter-utils";

const ROW_COUNT = 4;

function formatLevel(level?: string | null) {
  if (!level) return "All Levels";
  return level.charAt(0).toUpperCase() + level.slice(1).toLowerCase();
}

function formatPrice(price: number | string | null | undefined) {
  const num = Number(price ?? 0);
  if (!num || num <= 0) return "Free";
  return `Tk ${num.toLocaleString()}`;
}

export function HomeFeaturedCourses() {
  const { data: courses = [], isLoading } = useCourses();
  const { data: menu = [] } = useSubjectsMenu();

  const [cur, setCur] = useState("");
  const [lvl, setLvl] = useState("");
  const [cls, setCls] = useState("");
  const [sub, setSub] = useState("");
  const [showAll, setShowAll] = useState(false);

  const normalizedCourses = useMemo(() => {
    const syllabusBySubjectSlug = new Map<string, { curName: string; syllabus: string }>();
    for (const cat of menu) {
      for (const s of cat.subjects) {
        for (const p of s.programs) {
          syllabusBySubjectSlug.set(p.name.toLowerCase(), {
            curName: cat.name,
            syllabus: s.name,
          });
        }
      }
    }

    return courses.map((course) => {
      const cleanTitle = course.title.replace(/\s*Crash Course\s*$/i, "").trim();
      const matched = syllabusBySubjectSlug.get(cleanTitle.toLowerCase());
      const curName = course.category?.name ?? matched?.curName ?? "General";
      const syllabus = matched?.syllabus ?? formatLevel(course.level);
      const classes = classesOf(syllabus);
      const subjectBase = baseOf(cleanTitle);

      return {
        course,
        curName,
        syllabus,
        classes,
        subjectBase,
        cleanTitle,
      };
    });
  }, [courses, menu]);

  // Cascading dropdown options: Curriculum -> Syllabus -> Class -> Subject
  const {
    curOptions,
    lvlOptions,
    clsOptions,
    subOptions,
    filteredCourses,
    effectiveCur,
    effectiveLvl,
    effectiveCls,
    effectiveSub,
  } = useMemo(() => {
    let left = normalizedCourses;

    const curSet = new Set<string>();
    for (const item of left) curSet.add(item.curName);
    const curOpts = Array.from(curSet).map((v) => ({ value: v, label: v }));
    const eCur = curOpts.some((o) => o.value === cur) ? cur : "";
    if (eCur) left = left.filter((item) => item.curName === eCur);

    const lvlSet = new Set<string>();
    for (const item of left) lvlSet.add(item.syllabus);
    const lvlOpts = Array.from(lvlSet).map((v) => ({ value: v, label: v }));
    const eLvl = lvlOpts.some((o) => o.value === lvl) ? lvl : "";
    if (eLvl) left = left.filter((item) => item.syllabus === eLvl);

    const clsSet = new Set<string>();
    for (const item of left) {
      for (const c of item.classes) clsSet.add(c);
    }
    const clsOpts = Array.from(clsSet)
      .sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))
      .map((v) => ({ value: v, label: v }));
    const eCls = clsOpts.some((o) => o.value === cls) ? cls : "";
    if (eCls) left = left.filter((item) => item.classes.includes(eCls));

    const baseSet = new Set<string>();
    for (const item of left) baseSet.add(item.subjectBase);
    const subOpts = Array.from(baseSet).map((base) => {
      const fullNames = new Set(
        left.filter((item) => item.subjectBase === base).map((item) => item.cleanTitle)
      );
      return {
        value: base,
        label: fullNames.size === 1 ? Array.from(fullNames)[0]! : base,
      };
    });
    const eSub = subOpts.some((o) => o.value === sub) ? sub : "";
    if (eSub) left = left.filter((item) => item.subjectBase === eSub);

    return {
      curOptions: curOpts,
      lvlOptions: lvlOpts,
      clsOptions: clsOpts,
      subOptions: subOpts,
      filteredCourses: left,
      effectiveCur: eCur,
      effectiveLvl: eLvl,
      effectiveCls: eCls,
      effectiveSub: eSub,
    };
  }, [normalizedCourses, cur, lvl, cls, sub]);

  const hasFilter = Boolean(effectiveCur || effectiveLvl || effectiveCls || effectiveSub);
  const oneRowMode = !showAll && !hasFilter;
  const visibleCourses = useMemo(() => {
    if (showAll) return filteredCourses;
    if (oneRowMode) return filteredCourses.slice(0, ROW_COUNT);
    return filteredCourses.slice(0, 8);
  }, [filteredCourses, showAll, oneRowMode]);

  const scopeParts = useMemo(() => {
    return [effectiveCur, effectiveLvl, effectiveCls, effectiveSub]
      .filter(Boolean)
      .join(" · ");
  }, [effectiveCur, effectiveLvl, effectiveCls, effectiveSub]);

  const resetFilters = () => {
    setCur("");
    setLvl("");
    setCls("");
    setSub("");
    setShowAll(false);
  };

  return (
    <section
      id="courses"
      className="scroll-mt-[72px] bg-white pb-10 pt-14 lg:scroll-mt-[84px]"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 2xl:max-w-[1440px] min-[2000px]:max-w-[1680px]">
        {/* Section Heading */}
        <div className="mb-6">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <p className="m-0 flex items-center gap-2 text-[clamp(24px,4vw,36px)] font-bold leading-[1.1] tracking-[-0.03em] text-[#D93A2E]">
              <span className="inline-grid h-[0.92em] w-[0.92em] shrink-0" aria-hidden>
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-full w-full">
                  <path d="M14.2 1.5 3.8 13.3c-.5.6-.1 1.4.6 1.4h6l-1.3 7.1c-.1.9.9 1.3 1.5.7L20.3 10.7c.5-.6.1-1.4-.6-1.4h-5.6l1.6-7c.2-.9-.9-1.5-1.5-.8z" />
                </svg>
              </span>
              Crash Courses
            </p>
            <h2 className="text-[clamp(24px,4vw,36px)] font-bold leading-[1.1] tracking-[-0.03em] text-[#14132B]">
              Choose your course
            </h2>
          </div>
        </div>

        {/* 4 Pickers: Curriculum, Syllabus, Class, Subject */}
        <div className="grid grid-cols-1 gap-4 min-[521px]:grid-cols-2 min-[1001px]:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.3fr)]">
          <div>
            <label
              htmlFor="cCur"
              className="mb-2 block text-[14px] font-semibold text-[#4A4866]"
            >
              Curriculum
            </label>
            <div className="relative">
              <select
                id="cCur"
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
              htmlFor="cLvl"
              className="mb-2 block text-[14px] font-semibold text-[#4A4866]"
            >
              Syllabus
            </label>
            <div className="relative">
              <select
                id="cLvl"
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
              htmlFor="cCls"
              className="mb-2 block text-[14px] font-semibold text-[#4A4866]"
            >
              Class
            </label>
            <div className="relative">
              <select
                id="cCls"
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
              htmlFor="cSub"
              className="mb-2 block text-[14px] font-semibold text-[#4A4866]"
            >
              Subject
            </label>
            <div className="relative">
              <select
                id="cSub"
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
            "Loading crash courses…"
          ) : filteredCourses.length > 0 ? (
            <>
              {filteredCourses.length} crash course
              {filteredCourses.length === 1 ? "" : "s"}
              {scopeParts ? (
                <>
                  {" "}
                  in <b className="font-bold text-[#14132B]">{scopeParts}</b>
                </>
              ) : null}
            </>
          ) : (
            <>
              No crash courses
              {scopeParts ? (
                <>
                  {" "}
                  in <b className="font-bold text-[#14132B]">{scopeParts}</b>
                </>
              ) : null}{" "}
              yet
            </>
          )}
          {hasFilter ? (
            <>
              {". "}
              <button
                type="button"
                onClick={resetFilters}
                className="cursor-pointer font-semibold text-[#D93A2E] underline underline-offset-2 hover:text-[#A8211A]"
              >
                Show all crash courses
              </button>
            </>
          ) : null}
        </p>

        {/* Course Cards Grid */}
        {isLoading ? (
          <div className="mt-4 grid grid-cols-1 gap-4 min-[601px]:grid-cols-2 min-[1061px]:grid-cols-4 xl:gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-[290px] animate-pulse rounded-[24px] border-2 border-[#ECEAF5] bg-[#F3F1FB]"
              />
            ))}
          </div>
        ) : visibleCourses.length > 0 ? (
          <div
            className={cn(
              "mt-4 grid gap-4 xl:gap-6",
              oneRowMode
                ? "max-[1060px]:-mx-4 max-[1060px]:auto-cols-[min(300px,86vw)] max-[1060px]:grid-flow-col max-[1060px]:snap-x max-[1060px]:snap-proximity max-[1060px]:overflow-x-auto max-[1060px]:px-4 max-[1060px]:pb-3 max-[1060px]:pt-1.5 sm:max-[1060px]:-mx-6 sm:max-[1060px]:px-6 min-[1061px]:grid-cols-4 min-[1061px]:auto-rows-fr"
                : "grid-cols-1 min-[601px]:grid-cols-2 min-[1061px]:grid-cols-4 min-[1061px]:auto-rows-fr"
            )}
          >
            {visibleCourses.map(({ course, curName, syllabus }) => (
              <Link
                key={course.id}
                href={ROUTES.courseDetail(course.slug)}
                className={cn(
                  "group flex flex-col overflow-hidden rounded-[24px] border-2 border-[#14132B] bg-white text-[#14132B] no-underline transition duration-150 hover:-translate-y-[3px] hover:shadow-[0_5px_0_#14132B]",
                  oneRowMode && "max-[1060px]:snap-start"
                )}
              >
                {/* Card Header */}
                <div className="flex min-h-[136px] flex-col items-start gap-1 border-b-2 border-[#14132B] bg-gradient-to-br from-[#DB3C30] to-[#A8211A] px-4 py-3.5 text-white min-[601px]:min-h-[142px] xl:px-5 min-[1600px]:min-h-[147px]">
                  <span className="mb-[3px] rounded-full bg-white px-2.5 py-0.5 text-[13px] font-bold text-[#14132B]">
                    Crash course
                  </span>
                  <span className="text-[13px] font-semibold leading-[1.4] text-white/95">
                    {curName} · {syllabus}
                  </span>
                  <h3 className="m-0 overflow-wrap-anywhere text-[20px] font-bold leading-[1.25] tracking-[-0.02em] text-white min-[1061px]:max-[1200px]:text-[18px] min-[1600px]:text-[22px]">
                    {course.title}
                  </h3>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col gap-2.5 px-4 pb-3.5 pt-3 xl:px-5 xl:pb-4 xl:pt-3.5">
                  <ul className="m-0 grid list-none grid-cols-2 justify-between gap-x-2 gap-y-1.5 p-0 text-[13px] text-[#4A4866] xl:text-[14px]">
                    <li>✓ Key concepts</li>
                    <li>✓ Past papers</li>
                    <li>✓ Practice exams</li>
                  </ul>

                  <div className="mt-auto flex flex-wrap items-end justify-between gap-2.5 border-t border-[#ECEAF5] pt-2.5">
                    <div>
                      {course.regularPrice && Number(course.regularPrice) > Number(course.price) ? (
                        <small className="block text-[13px] text-[#4A4866] line-through">
                          Tk {Number(course.regularPrice).toLocaleString()}
                        </small>
                      ) : null}
                      <div className="text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-[#14132B] tabular-nums">
                        {formatPrice(course.price)}
                      </div>
                    </div>
                    <span className="inline-flex items-center justify-center rounded-full bg-[#14132B] px-[18px] py-[9px] text-[15px] font-semibold leading-none text-white transition-colors group-hover:bg-[#2a2850]">
                      Enrol
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-[24px] border-2 border-dashed border-[#D5D2E6] bg-[#F3F1FB]/50 p-8 text-center">
            <p className="text-[16px] font-semibold text-[#4A4866]">
              No crash courses matched your selected filters.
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

        {/* Show All */}
        {!showAll && filteredCourses.length > visibleCourses.length ? (
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border-2 border-[#14132B] bg-white px-6 text-[15px] font-semibold text-[#14132B] transition-colors hover:bg-[#F3F1FB]"
            >
              Show all {filteredCourses.length} crash courses
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
