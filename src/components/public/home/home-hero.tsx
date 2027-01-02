"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  FileCheck,
  Video,
  Wallet,
} from "lucide-react";
import { ROUTES } from "@/constants";
import { useCourses, useSubjectsMenu } from "@/hooks";
import { cn } from "@/utils";

type SearchScope = "subjects" | "courses";

type SearchHit = {
  id: string;
  group: "subjects" | "courses";
  title: string;
  subtitle: string;
  badge: string;
  href: string;
};

const HERO_SLIDES = [
  {
    src: "/hero-student-lms.jpg",
    alt: "A smiling student writes notes while studying on a laptop, with Mathematics, Physics and Chemistry books on the desk",
    topDot: "#FF5A4E",
    topLabel: "Online class · Mon 8:00 AM",
    bottomHighlight: "83%",
    bottomLabel: "practice score",
  },
  {
    src: "/hero-slide-classroom.jpg",
    alt: "A friendly teacher explains a physics graph on a glass whiteboard to smiling students in a bright classroom",
    topDot: "#6C4CF5",
    topLabel: "Classroom batch · Gulshan-2",
    bottomHighlight: "45+",
    bottomLabel: "subjects covered",
  },
  {
    src: "/hero-slide-live.jpg",
    alt: "A smiling student wearing headphones attends a live online class on her laptop and takes notes",
    topDot: "#00A88F",
    topLabel: "Live Q&A · Zoom & Meet",
    bottomHighlight: "100%",
    bottomLabel: "recorded backup",
  },
  {
    src: "/hero-slide-revision.jpg",
    alt: "Two students collaborate at a desk with past paper booklets, a scientific calculator, and a tablet",
    topDot: "#FFB020",
    topLabel: "Past papers · Timed mocks",
    bottomHighlight: "24/7",
    bottomLabel: "question bank",
  },
] as const;

export function HomeHero() {
  const router = useRouter();
  const { data: menu = [] } = useSubjectsMenu();
  const { data: coursesData } = useCourses();

  const [scope, setScope] = useState<SearchScope>("subjects");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const searchBoxRef = useRef<HTMLFormElement>(null);
  const touchStartX = useRef<number | null>(null);

  const stats = useMemo(() => {
    const curriculaCount = menu.length;
    const subjectsCount = menu.reduce((sum, c) => sum + c.subjects.length, 0);
    const programsCount = menu.reduce(
      (sum, c) => sum + c.subjects.reduce((s2, sub) => s2 + sub.programs.length, 0),
      0
    );
    const coursesCount = coursesData?.length ?? 0;
    return {
      curriculaCount: curriculaCount || 4,
      subjectsCount: subjectsCount || 13,
      programsCount: programsCount || 45,
      coursesCount: coursesCount || 3,
    };
  }, [menu, coursesData]);

  const allItems = useMemo<SearchHit[]>(() => {
    const items: SearchHit[] = [];

    for (const cat of menu) {
      for (const sub of cat.subjects) {
        for (const prog of sub.programs) {
          items.push({
            id: `prog-${prog.id}`,
            group: "subjects",
            title: `${sub.name} — ${prog.name}`,
            subtitle: cat.name,
            badge: "Subject",
            href: ROUTES.subjectQuestionbank(prog.slug),
          });
        }
      }
    }

    for (const course of coursesData ?? []) {
      items.push({
        id: `course-${course.id}`,
        group: "courses",
        title: course.title,
        subtitle: course.category?.name ?? "Crash Course",
        badge: Number(course.price ?? 0) <= 0 ? "Free" : `৳${course.price}`,
        href: ROUTES.courseDetail(course.slug),
      });
    }

    return items;
  }, [menu, coursesData]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const scoped = allItems.filter((item) => item.group === scope);
    const pool = q
      ? scoped.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.subtitle.toLowerCase().includes(q)
        )
      : scoped;
    return pool.slice(0, 8);
  }, [allItems, query, scope]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  useEffect(() => {
    if (isPaused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const activeSlide = HERO_SLIDES[slideIndex];
  const goToPrevSlide = () =>
    setSlideIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const goToNextSlide = () => setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const startX = touchStartX.current;
    const endX = e.changedTouches[0]?.clientX;
    touchStartX.current = null;
    setIsPaused(false);
    if (startX === null || endX === undefined) return;
    const diff = startX - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goToNextSlide();
      else goToPrevSlide();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (suggestions[0]) {
      setOpen(false);
      router.push(suggestions[0].href);
      return;
    }
    router.push(scope === "courses" ? ROUTES.courses : "/#curricula");
  };

  return (
    <div className="bg-white text-[#14132B]">
      {/* Hero Section */}
      <section
        id="top"
        className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-7 px-4 pb-8 pt-7 sm:px-6 md:gap-8 md:pb-10 md:pt-10 lg:flex-nowrap lg:gap-10 lg:py-8 min-[1401px]:gap-12 min-[1401px]:py-9 2xl:max-w-[1440px] min-[2000px]:max-w-[1680px]"
      >
        {/* Left Column */}
        <div className="min-w-0 flex-[999_1_520px] lg:flex-1">
          <div className="mb-4 flex flex-wrap gap-1.5 sm:mb-[22px] sm:gap-2">
            <span className="rounded-full bg-[#FFE9E7] px-2.5 py-1 text-[13px] font-bold text-[#B3261E] sm:px-3 sm:py-[5px] sm:text-[14px]">
              Cambridge
            </span>
            <span className="rounded-full bg-[#EEEAFE] px-2.5 py-1 text-[13px] font-bold text-[#4B2FCF] sm:px-3 sm:py-[5px] sm:text-[14px]">
              Pearson Edexcel
            </span>
            <span className="rounded-full bg-[#DDF5F0] px-2.5 py-1 text-[13px] font-bold text-[#00695A] sm:px-3 sm:py-[5px] sm:text-[14px]">
              IB
            </span>
            <span className="rounded-full bg-[#FFF3D9] px-2.5 py-1 text-[13px] font-bold text-[#8A5A00] sm:px-3 sm:py-[5px] sm:text-[14px]">
              NCTB(EV)
            </span>
          </div>

          <h1 className="text-balance text-[32px] font-bold leading-[1.1] tracking-[-0.03em] text-[#14132B] md:text-[40px] lg:text-[48px] min-[1600px]:text-[56px]">
            Learn <span className="text-[#6C4CF5]">Your Way.</span>
            <br />
            Ace <span className="text-[#FF5A4E]">Your Exams.</span>
          </h1>

          <p className="mt-[18px] text-[20px] font-bold leading-[1.3] tracking-[-0.02em] text-[#14132B] min-[1600px]:text-[22px]">
            One LMS. Every way to learn.
          </p>

          <p className="mt-3 max-w-[560px] text-[18px] font-bold leading-[1.55] text-[#4A4866] max-[900px]:max-w-none min-[2000px]:max-w-[680px]">
            Explore <span className="text-[#B3261E]">Cambridge</span>,{" "}
            <span className="text-[#4B2FCF]">Edexcel</span>,{" "}
            <span className="text-[#00695A]">IB</span> and{" "}
            <span className="text-[#8A5A00]">NCTB (English Version)</span> courses. Join{" "}
            <span className="text-[#D93A2E]">classroom sessions</span>, attend{" "}
            <span className="text-[#D93A2E]">live online classes</span>, or learn anytime
            with <span className="text-[#D93A2E]">recorded courses</span>.
          </p>

          <p className="mb-6 mt-2.5 max-w-[560px] text-[18px] font-bold leading-[1.55] text-[#4A4866] max-[900px]:max-w-none min-[2000px]:max-w-[680px]">
            Everything you need for{" "}
            <span className="text-[#D93A2E]">exam preparation</span>, from lessons to
            practice and revision, in one place.
          </p>

          {/* Search Pill */}
          <form
            ref={searchBoxRef}
            role="search"
            onSubmit={handleSubmit}
            autoComplete="off"
            className="relative z-20 flex max-w-[660px] flex-wrap items-center rounded-[22px] border-2 border-[#14132B] bg-white p-1 transition-shadow focus-within:shadow-[0_0_0_4px_#EEEAFE] min-[521px]:flex-nowrap min-[521px]:rounded-full min-[521px]:p-[5px] max-[900px]:max-w-none"
          >
            <div className="relative flex-[1_0_100%] min-[521px]:flex-none">
              <label htmlFor="heroScope" className="sr-only">
                Search in
              </label>
              <select
                id="heroScope"
                value={scope}
                onChange={(e) => {
                  setScope(e.target.value as SearchScope);
                  setOpen(true);
                }}
                className={cn(
                  "h-[46px] w-full cursor-pointer appearance-none rounded-t-[16px] border-b py-0 pl-3.5 pr-[34px] text-[16px] font-bold outline-none transition-colors min-[521px]:w-auto min-[521px]:rounded-l-full min-[521px]:rounded-tr-none min-[521px]:border-b-0 min-[521px]:border-r min-[521px]:pl-[18px]",
                  scope === "subjects"
                    ? "border-[#C9BEFB] bg-[#EEEAFE] text-[#4B2FCF] hover:bg-[#E0D9FD]"
                    : "border-[#FFC2BD] bg-[#FFE9E7] text-[#B3261E] hover:bg-[#FFDAD6]"
                )}
              >
                <option value="subjects" className="bg-[#EEEAFE] font-bold text-[#4B2FCF]">
                  Regular Courses
                </option>
                <option value="courses" className="bg-[#FFE9E7] font-bold text-[#B3261E]">
                  Crash Courses
                </option>
              </select>
              <ChevronDown
                className={cn(
                  "pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 stroke-[3]",
                  scope === "subjects" ? "text-[#4B2FCF]" : "text-[#B3261E]"
                )}
                aria-hidden
              />
            </div>

            <label htmlFor="heroq" className="sr-only">
              {scope === "subjects" ? "Search Regular Courses" : "Search Crash Courses"}
            </label>
            <input
              id="heroq"
              type="search"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              placeholder={
                scope === "subjects"
                  ? "Search by subject or code"
                  : "Search crash courses..."
              }
              className="h-[50px] min-w-0 flex-1 border-0 bg-transparent pl-3.5 pr-2.5 text-[16px] font-normal text-[#14132B] outline-none placeholder:text-[#5E5C78] min-[521px]:h-[46px] min-[521px]:pl-4"
            />

            <button
              type="submit"
              className="h-[46px] flex-none cursor-pointer rounded-[16px] bg-[#6C4CF5] px-5 text-[16px] font-semibold text-white transition-colors hover:bg-[#4B2FCF] min-[521px]:rounded-full min-[521px]:px-[26px]"
            >
              Search
            </button>

            {open && (
              <div
                role="listbox"
                aria-label="Search suggestions"
                className="absolute -left-[2px] -right-[2px] top-[calc(100%+8px)] max-h-[min(400px,60vh)] overflow-auto overscroll-contain rounded-[18px] border border-[#D5D2E6] bg-white p-2 shadow-[0_12px_30px_rgba(20,19,43,0.14)]"
              >
                <div
                  className={cn(
                    "flex justify-between gap-3 px-3 py-1.5 text-[13px] font-bold",
                    scope === "subjects" ? "text-[#4B2FCF]" : "text-[#B3261E]"
                  )}
                >
                  <span>
                    {scope === "subjects" ? "Regular Courses" : "Crash Courses"}
                  </span>
                  <span>{suggestions.length} found</span>
                </div>
                {suggestions.length === 0 ? (
                  <p className="px-3 py-2.5 text-sm text-[#4A4866]">
                    No matches found. Try another keyword.
                  </p>
                ) : (
                  suggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        router.push(item.href);
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors hover:bg-[#F3F1FB]"
                    >
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[14px] font-semibold leading-snug text-[#14132B]">
                          {item.title}
                        </b>
                        <small className="block truncate text-[13px] text-[#5E5C78]">
                          {item.subtitle}
                        </small>
                      </span>
                      <em className="flex-none text-[13px] font-bold not-italic text-[#5E5C78]">
                        {item.badge}
                      </em>
                    </button>
                  ))
                )}
              </div>
            )}
          </form>

          <p className="mt-4 text-[14px] text-[#5E5C78]">
            {stats.curriculaCount} curricula · {stats.subjectsCount} classes and levels ·{" "}
            {stats.programsCount} subjects · {stats.coursesCount} crash courses
          </p>
        </div>

        {/* Right Column: Student Photo Slider + Floating Badges */}
        <div
          className="relative mx-auto mb-3 mt-2 block w-full flex-[1_1_100%] min-[521px]:mt-0 min-[521px]:max-w-[520px] lg:mx-0 lg:mb-0 lg:flex-[0_1_42%] lg:max-w-[520px] min-[1401px]:flex-[0_1_560px] min-[1401px]:max-w-[560px] min-[2000px]:max-w-[720px]"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          role="region"
          aria-roledescription="carousel"
          aria-label="Student learning highlights"
        >
          <div className="relative overflow-hidden rounded-[26px] bg-[#F3F1FB] min-[521px]:rounded-[34px]">
            <div
              className="flex transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${slideIndex * 100}%)` }}
            >
              {HERO_SLIDES.map((slide, idx) => (
                <div key={slide.src} className="w-full shrink-0">
                  <Image
                    src={slide.src}
                    alt={slide.alt}
                    width={1400}
                    height={933}
                    priority={idx === 0}
                    className="block aspect-[3/2] h-auto w-full object-cover"
                  />
                </div>
              ))}
            </div>

            {/* Slide Dots */}
            <div
              className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#14132B]/15 bg-white/90 px-2.5 py-1.5 backdrop-blur-sm min-[521px]:bottom-3.5 min-[521px]:left-4 min-[521px]:translate-x-0"
              role="tablist"
              aria-label="Choose slide"
            >
              {HERO_SLIDES.map((slide, idx) => {
                const isActive = idx === slideIndex;
                return (
                  <button
                    key={slide.src}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Slide ${idx + 1} of ${HERO_SLIDES.length}`}
                    onClick={() => setSlideIndex(idx)}
                    className={cn(
                      "h-2 cursor-pointer rounded-full transition-all duration-200",
                      isActive ? "w-5 bg-[#6C4CF5]" : "w-2 bg-[#14132B]/30 hover:bg-[#14132B]/60"
                    )}
                  />
                );
              })}
            </div>
          </div>

          <span className="absolute -top-3.5 left-2.5 z-10 flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-[#14132B] bg-white px-3 py-1.5 text-[12px] font-bold text-[#14132B] shadow-[0_3px_0_#14132B] transition-all duration-200 min-[521px]:-left-3.5 min-[521px]:-top-[18px] min-[521px]:px-3.5 min-[521px]:py-2.5 min-[521px]:text-[13px] min-[521px]:shadow-[0_5px_0_#14132B]">
            <i
              className="h-2.5 w-2.5 rounded-full transition-colors duration-200"
              style={{ backgroundColor: activeSlide.topDot }}
            />
            {activeSlide.topLabel}
          </span>

          <span className="absolute -bottom-[18px] right-2.5 z-10 hidden items-center gap-2 whitespace-nowrap rounded-full border-2 border-[#14132B] bg-white px-3.5 py-2.5 text-[13px] font-bold text-[#14132B] shadow-[0_5px_0_#14132B] transition-all duration-200 min-[521px]:-right-3.5 min-[521px]:flex">
            <b className="text-[16px] font-bold text-[#00806D]">
              {activeSlide.bottomHighlight}
            </b>{" "}
            {activeSlide.bottomLabel}
          </span>
        </div>
      </section>

      {/* Online Admission, Fees Payment & Live Classes Gate */}
      <section
        className="bg-[#F3F1FB]"
        id="admission-fees"
        aria-label="Admission, fees and live classes"
      >
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-[22px] px-4 pb-9 pt-7 sm:px-6 md:gap-6 md:pb-[42px] md:pt-9 min-[1101px]:grid-cols-3 min-[1101px]:gap-5 xl:gap-6 2xl:max-w-[1440px] min-[2000px]:max-w-[1680px]">
          {/* Online Admission */}
          <Link
            href={ROUTES.auth.register}
            className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-[28px] bg-[#BDEBE1] p-5 text-[#14132B] no-underline shadow-[0_8px_0_#8CCFC1] transition duration-150 hover:-translate-y-1 hover:shadow-[0_12px_0_#8CCFC1] active:translate-y-1 min-[761px]:max-[1100px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[761px]:max-[1100px]:p-6 min-[1101px]:grid-rows-[1fr_auto] min-[1101px]:gap-x-4 min-[1101px]:gap-y-3.5 min-[1101px]:px-[22px] min-[1101px]:py-[15px]"
          >
            <span className="grid h-[68px] w-[68px] place-items-center rounded-[20px] bg-white text-[#00695A] min-[1101px]:h-[72px] min-[1101px]:w-[72px]">
              <FileCheck className="h-9 w-9 min-[1101px]:h-[38px] min-[1101px]:w-[38px]" aria-hidden />
            </span>
            <span className="min-w-0">
              <h2 className="text-[20px] font-bold leading-[1.25] tracking-[-0.02em] text-[#14132B] min-[1600px]:text-[22px]">
                Online Admission
              </h2>
              <p className="mt-1 text-[16px] font-medium leading-[1.5] text-[#14132B] min-[1101px]:mt-1.5">
                Fill in one form and get your student ID.
              </p>
            </span>
            <span className="col-span-full inline-flex min-h-[58px] items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#00695A] px-6 text-[16px] font-semibold text-white min-[761px]:max-[1100px]:col-span-1 min-[761px]:max-[1100px]:min-w-[200px] min-[1101px]:col-span-full min-[1101px]:min-h-[46px]">
              Apply Now
              <ArrowRight
                className="h-[22px] w-[22px] stroke-[2.6] transition-transform group-hover:translate-x-1.5"
                aria-hidden
              />
            </span>
          </Link>

          {/* Fees Payment */}
          <Link
            href={ROUTES.student.payments}
            className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-[28px] bg-[#D6CDFF] p-5 text-[#14132B] no-underline shadow-[0_8px_0_#AFA0F2] transition duration-150 hover:-translate-y-1 hover:shadow-[0_12px_0_#AFA0F2] active:translate-y-1 min-[761px]:max-[1100px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[761px]:max-[1100px]:p-6 min-[1101px]:grid-rows-[1fr_auto] min-[1101px]:gap-x-4 min-[1101px]:gap-y-3.5 min-[1101px]:px-[22px] min-[1101px]:py-[15px]"
          >
            <span className="grid h-[68px] w-[68px] place-items-center rounded-[20px] bg-white text-[#4B2FCF] min-[1101px]:h-[72px] min-[1101px]:w-[72px]">
              <Wallet className="h-9 w-9 min-[1101px]:h-[38px] min-[1101px]:w-[38px]" aria-hidden />
            </span>
            <span className="min-w-0">
              <h2 className="text-[20px] font-bold leading-[1.25] tracking-[-0.02em] text-[#14132B] min-[1600px]:text-[22px]">
                Fees Payment
              </h2>
              <p className="mt-1 text-[16px] font-medium leading-[1.5] text-[#14132B] min-[1101px]:mt-1.5">
                Pay Monthly Tuition Fees through the gateway or in cash at our centre.
              </p>
            </span>
            <span className="col-span-full inline-flex min-h-[58px] items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#4B2FCF] px-6 text-[16px] font-semibold text-white min-[761px]:max-[1100px]:col-span-1 min-[761px]:max-[1100px]:min-w-[200px] min-[1101px]:col-span-full min-[1101px]:min-h-[46px]">
              Pay Fees
              <ArrowRight
                className="h-[22px] w-[22px] stroke-[2.6] transition-transform group-hover:translate-x-1.5"
                aria-hidden
              />
            </span>
          </Link>

          {/* Live Classes */}
          <Link
            href="/#live"
            className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-[28px] bg-[#C6E5FA] p-5 text-[#14132B] no-underline shadow-[0_8px_0_#95C6E8] transition duration-150 hover:-translate-y-1 hover:shadow-[0_12px_0_#95C6E8] active:translate-y-1 min-[761px]:max-[1100px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[761px]:max-[1100px]:p-6 min-[1101px]:grid-rows-[1fr_auto] min-[1101px]:gap-x-4 min-[1101px]:gap-y-3.5 min-[1101px]:px-[22px] min-[1101px]:py-[15px]"
          >
            <span className="grid h-[68px] w-[68px] place-items-center rounded-[20px] bg-white text-[#0B5A8F] min-[1101px]:h-[72px] min-[1101px]:w-[72px]">
              <Video className="h-9 w-9 min-[1101px]:h-[38px] min-[1101px]:w-[38px]" aria-hidden />
            </span>
            <span className="min-w-0">
              <h2 className="text-[20px] font-bold leading-[1.25] tracking-[-0.02em] text-[#14132B] min-[1600px]:text-[22px]">
                Live Classes
              </h2>
              <p className="mt-1 text-[16px] font-medium leading-[1.5] text-[#14132B] min-[1101px]:mt-1.5">
                Learn with your teacher, online or in person at our centre.
              </p>
            </span>
            <span className="col-span-full inline-flex min-h-[58px] items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#0B5A8F] px-6 text-[16px] font-semibold text-white min-[761px]:max-[1100px]:col-span-1 min-[761px]:max-[1100px]:min-w-[200px] min-[1101px]:col-span-full min-[1101px]:min-h-[46px]">
              View Classes
              <ArrowRight
                className="h-[22px] w-[22px] stroke-[2.6] transition-transform group-hover:translate-x-1.5"
                aria-hidden
              />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
