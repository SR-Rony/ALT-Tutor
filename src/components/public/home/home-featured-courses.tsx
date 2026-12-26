"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ROUTES } from "@/constants";
import { useCourses } from "@/hooks";
import { cn } from "@/utils";

const CARD_PALETTES = [
  { bg: "#FFE9E7", tag: "#D93A2E" },
  { bg: "#EEEAFE", tag: "#4B2FCF" },
  { bg: "#DDF5F0", tag: "#00806D" },
  { bg: "#FFF3D9", tag: "#8A5A00" },
];

type PlanLength = "1m" | "6m" | "12m";

export function HomeFeaturedCourses() {
  const { data: courses = [], isLoading } = useCourses();
  const [plan, setPlan] = useState<PlanLength>("1m");

  const visibleCourses = useMemo(() => courses.slice(0, 8), [courses]);

  const formatPlanPrice = (basePrice: number | string | null | undefined) => {
    const raw = Number(basePrice ?? 0);
    if (!raw || raw <= 0) return "Free";
    const mult = plan === "12m" ? 0.9 : plan === "6m" ? 0.95 : 1;
    return `৳${Math.round(raw * mult).toLocaleString()}`;
  };

  return (
    <section id="courses" className="mx-auto max-w-[1280px] px-6 pb-12 pt-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1.5 text-sm font-bold text-[#6C4CF5]">Courses</p>
          <h2 className="text-[clamp(34px,4vw,52px)] font-extrabold leading-tight tracking-[-0.02em] text-[#14132B]">
            Choose your course
          </h2>
        </div>

        <div
          role="group"
          aria-label="Plan length"
          className="flex rounded-full bg-[#F3F1FB] p-1"
        >
          {(
            [
              { id: "1m", label: "Standard" },
              { id: "6m", label: "6 months −5%" },
              { id: "12m", label: "12 months −10%" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={plan === item.id}
              onClick={() => setPlan(item.id)}
              className={cn(
                "min-h-[40px] cursor-pointer rounded-full px-4 text-sm font-bold transition",
                plan === item.id
                  ? "bg-[#14132B] text-white"
                  : "bg-transparent text-[#14132B] hover:text-[#6C4CF5]"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-3 text-sm text-[#4A4866]">
        {isLoading
          ? "Loading courses…"
          : `Showing ${visibleCourses.length} course${visibleCourses.length === 1 ? "" : "s"}`}
      </p>

      {visibleCourses.length === 0 && !isLoading ? (
        <div className="rounded-[24px] border-2 border-dashed border-[#ECEAF5] p-8 text-center text-sm text-[#4A4866]">
          No courses published yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleCourses.map((course, idx) => {
            const palette = CARD_PALETTES[idx % CARD_PALETTES.length]!;
            return (
              <article
                key={course.id}
                className="flex flex-col overflow-hidden rounded-[24px] border-2 border-[#14132B] bg-white transition hover:-translate-y-0.5 hover:shadow-[0_7px_0_#14132B]"
              >
                <div
                  style={{ backgroundColor: palette.bg }}
                  className="min-h-[150px] border-b-2 border-[#14132B] p-5"
                >
                  <span
                    style={{ color: palette.tag }}
                    className="inline-block rounded-full bg-white px-3 py-1 text-xs font-bold"
                  >
                    {course.category?.name ?? "Course"}
                  </span>
                  <h3 className="mt-4 text-[24px] font-extrabold leading-[1.1] text-[#14132B]">
                    {course.title}
                  </h3>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <ul className="grid grid-cols-2 gap-1.5 text-sm text-[#4A4866]">
                    <li>Key Concepts</li>
                    <li>Question Bank</li>
                    <li>Past Papers</li>
                    <li>Practice Exams</li>
                  </ul>

                  <div className="flex items-center justify-between gap-3 border-t border-[#ECEAF5] pt-3">
                    <span className="text-[28px] font-extrabold leading-none text-[#14132B]">
                      {formatPlanPrice(course.price)}
                    </span>
                    <Link
                      href={ROUTES.courseDetail(course.slug)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#14132B] px-4 py-2.5 text-sm font-bold text-white no-underline transition hover:bg-[#2a2850]"
                    >
                      View
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="mt-7 flex justify-center">
        <Link
          href={ROUTES.courses}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-[#14132B] bg-white px-6 text-sm font-bold text-[#14132B] no-underline transition hover:bg-[#F3F1FB]"
        >
          Browse all courses
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
