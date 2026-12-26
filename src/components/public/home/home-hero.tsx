"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckSquare, ChevronDown, Wallet } from "lucide-react";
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

export function HomeHero() {
  const router = useRouter();
  const { data: menu = [] } = useSubjectsMenu();
  const { data: coursesData } = useCourses();

  const [scope, setScope] = useState<SearchScope>("subjects");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const searchBoxRef = useRef<HTMLFormElement>(null);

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
      programsCount: programsCount || 42,
      coursesCount: coursesCount || 5,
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
        subtitle: course.category?.name ?? "Course",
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
        className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-12 px-6 pb-14 pt-12 md:pt-16"
      >
        {/* Left Column */}
        <div className="min-w-0 flex-[999_1_520px]">
          <div className="mb-5 flex flex-wrap gap-2">
            <span className="rounded-full bg-[#FFE9E7] px-3 py-1 text-sm font-bold text-[#B3261E]">
              Cambridge
            </span>
            <span className="rounded-full bg-[#EEEAFE] px-3 py-1 text-sm font-bold text-[#4B2FCF]">
              Pearson Edexcel
            </span>
            <span className="rounded-full bg-[#DDF5F0] px-3 py-1 text-sm font-bold text-[#00695A]">
              IB
            </span>
            <span className="rounded-full bg-[#FFF3D9] px-3 py-1 text-sm font-bold text-[#8A5A00]">
              NCTB(EV)
            </span>
          </div>

          <h1 className="text-[clamp(44px,6vw,78px)] font-extrabold leading-[0.98] tracking-[-0.025em] text-[#14132B]">
            Every subject.
            <br />
            Every curriculum.
            <br />
            <span className="text-[#6C4CF5]">Live</span> and{" "}
            <span className="text-[#FF5A4E]">on demand.</span>
          </h1>

          <p className="my-6 max-w-[560px] text-[19px] leading-relaxed text-[#4A4866] sm:text-[20px]">
            Pick subjects from Cambridge, Edexcel, IB or NCTB(EV). Study key concepts,
            practise from the question bank, open past papers, sit timed exams and join
            live classes online.
          </p>

          {/* Search Pill */}
          <form
            ref={searchBoxRef}
            role="search"
            onSubmit={handleSubmit}
            autoComplete="off"
            className="relative z-20 flex max-w-[660px] items-center rounded-full border-2 border-[#14132B] bg-white p-[5px] transition-shadow focus-within:shadow-[0_0_0_4px_#EEEAFE]"
          >
            <div className="relative flex-none">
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
                  "h-[46px] cursor-pointer appearance-none rounded-l-full border-r py-0 pl-[18px] pr-9 text-[15px] font-bold outline-none transition-colors sm:text-[16px]",
                  scope === "subjects"
                    ? "border-[#C9BEFB] bg-[#EEEAFE] text-[#4B2FCF] hover:bg-[#E0D9FD]"
                    : "border-[#FFC2BD] bg-[#FFE9E7] text-[#B3261E] hover:bg-[#FFDAD6]"
                )}
              >
                <option value="subjects" className="bg-[#EEEAFE] font-bold text-[#4B2FCF]">
                  Curricula &amp; Subjects
                </option>
                <option value="courses" className="bg-[#FFE9E7] font-bold text-[#B3261E]">
                  Courses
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
              Search curricula, subjects and courses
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
                  : "Search courses..."
              }
              className="h-[46px] min-w-0 flex-1 border-0 bg-transparent px-4 text-[16px] text-[#14132B] outline-none placeholder:text-[#5E5C78]"
            />

            <button
              type="submit"
              className="h-[46px] flex-none cursor-pointer rounded-full bg-[#6C4CF5] px-6 text-[16px] font-bold text-white transition-colors hover:bg-[#4B2FCF]"
            >
              Search
            </button>

            {open && (
              <div
                role="listbox"
                aria-label="Search suggestions"
                className="absolute -left-[2px] -right-[2px] top-[calc(100%+8px)] max-h-[min(400px,60vh)] overflow-auto rounded-[18px] border border-[#D5D2E6] bg-white p-2 shadow-[0_12px_30px_rgba(20,19,43,0.14)]"
              >
                <div
                  className={cn(
                    "flex justify-between gap-3 px-3 py-1.5 text-[13px] font-bold",
                    scope === "subjects" ? "text-[#4B2FCF]" : "text-[#B3261E]"
                  )}
                >
                  <span>
                    {scope === "subjects" ? "Curricula & Subjects" : "Courses"}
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
                        <b className="block truncate text-[15px] leading-snug text-[#14132B]">
                          {item.title}
                        </b>
                        <small className="block truncate text-[13px] text-[#5E5C78]">
                          {item.subtitle}
                        </small>
                      </span>
                      <em className="flex-none text-xs font-bold not-italic text-[#5E5C78]">
                        {item.badge}
                      </em>
                    </button>
                  ))
                )}
              </div>
            )}
          </form>

          <p className="mt-4 text-sm text-[#5E5C78]">
            {stats.curriculaCount} curricula · {stats.subjectsCount} subjects ·{" "}
            {stats.programsCount} programs · {stats.coursesCount} courses
          </p>
        </div>

        {/* Right Column: Teacher & Students Illustration + Floating Badges */}
        <div className="relative mx-auto block min-w-0 flex-[1_1_400px] max-w-[480px]">
          <svg
            className="block aspect-[480/560] h-auto w-full rounded-[34px] object-cover"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 480 560"
            role="img"
            aria-labelledby="teachT"
          >
            <title id="teachT">
              A smiling teacher points to a formula on the board while students learn
              together
            </title>
            <defs>
              <clipPath id="teachClip">
                <rect width="480" height="560" rx="34" />
              </clipPath>
              <linearGradient id="teachBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#7B5CFF" />
                <stop offset="1" stopColor="#5A3BE6" />
              </linearGradient>
            </defs>
            <g clipPath="url(#teachClip)">
              <rect width="480" height="560" fill="url(#teachBg)" />
              <circle cx="452" cy="300" r="46" fill="#FFB020" opacity=".9" />
              <circle cx="24" cy="300" r="14" fill="#FF5A4E" />
              <circle cx="300" cy="30" r="6" fill="#fff" opacity=".45" />
              <path
                d="M0 440 Q240 400 480 440 V560 H0Z"
                fill="#4B2FCF"
                opacity=".5"
              />

              {/* board */}
              <rect x="30" y="54" width="268" height="182" rx="18" fill="#2A2850" />
              <rect x="40" y="64" width="248" height="162" rx="12" fill="#14132B" />
              <text
                x="62"
                y="118"
                fontFamily="system-ui,sans-serif"
                fontWeight="800"
                fontSize="40"
                fill="#fff"
              >
                F = ma
              </text>
              <text
                x="64"
                y="150"
                fontFamily="system-ui,sans-serif"
                fontWeight="600"
                fontSize="16"
                fill="#C9C7E0"
              >
                a = (v − u) / t
              </text>
              <path
                d="M62 208 V168 M62 208 H150"
                stroke="#C9C7E0"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M64 204 L140 174"
                stroke="#FFB020"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle cx="246" cy="104" r="20" fill="#00A88F" />
              <path
                d="M236 104 L243 111 L257 96"
                fill="none"
                stroke="#fff"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M196 170 l6 12 l13 2 l-10 9 l3 13 l-12 -7 l-12 7 l3 -13 l-10 -9 l13 -2z"
                fill="#FFB020"
              />
              <rect x="80" y="236" width="140" height="8" rx="4" fill="#2A2850" />

              {/* speech bubble */}
              <rect x="312" y="50" width="152" height="52" rx="26" fill="#fff" />
              <path d="M370 100 L384 124 L392 100Z" fill="#fff" />
              <text
                x="388"
                y="82"
                textAnchor="middle"
                fontFamily="system-ui,sans-serif"
                fontWeight="700"
                fontSize="17"
                fill="#14132B"
              >
                Great question!
              </text>

              {/* teacher */}
              <g>
                <circle cx="372" cy="146" r="15" fill="#1A1414" />
                <ellipse cx="372" cy="190" rx="33" ry="37" fill="#A8683F" />
                <path
                  d="M339 186 Q336 146 372 144 Q408 146 405 186 Q398 162 372 160 Q348 162 339 186Z"
                  fill="#1A1414"
                />
                <ellipse cx="339" cy="194" rx="6" ry="9" fill="#97592F" />
                <ellipse cx="405" cy="194" rx="6" ry="9" fill="#97592F" />
                <circle cx="339" cy="205" r="3" fill="#FFB020" />
                <circle cx="405" cy="205" r="3" fill="#FFB020" />
                <circle
                  cx="359"
                  cy="192"
                  r="10"
                  fill="none"
                  stroke="#14132B"
                  strokeWidth="2.5"
                />
                <circle
                  cx="385"
                  cy="192"
                  r="10"
                  fill="none"
                  stroke="#14132B"
                  strokeWidth="2.5"
                />
                <path d="M369 191 H375" stroke="#14132B" strokeWidth="2.5" />
                <circle cx="359" cy="193" r="3.5" fill="#1A1414" />
                <circle cx="385" cy="193" r="3.5" fill="#1A1414" />
                <path
                  d="M356 178 Q360 175 365 177 M379 177 Q384 175 388 178"
                  fill="none"
                  stroke="#1A1414"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M359 210 Q372 222 385 210 Q372 215 359 210Z"
                  fill="#fff"
                  stroke="#6E3424"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <ellipse cx="350" cy="207" rx="6" ry="3.5" fill="#E07A6A" opacity=".45" />
                <ellipse cx="394" cy="207" rx="6" ry="3.5" fill="#E07A6A" opacity=".45" />
                <rect x="362" y="222" width="20" height="20" rx="8" fill="#97592F" />
                <path
                  d="M334 256 Q334 240 352 238 L392 238 Q410 240 410 256 L432 560 L312 560Z"
                  fill="#00A88F"
                />
                <path
                  d="M396 238 Q412 242 410 262 L346 430 L322 420Z"
                  fill="#FF5A4E"
                />
                <path
                  d="M346 430 L322 420"
                  stroke="#FFB020"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M402 246 L336 424"
                  stroke="#FFB020"
                  strokeWidth="3"
                  strokeDasharray="2 6"
                  strokeLinecap="round"
                />
                <path
                  d="M318 500 Q372 484 428 500"
                  stroke="#00806D"
                  strokeWidth="3"
                  fill="none"
                />
                <path
                  d="M344 258 Q318 250 306 222"
                  fill="none"
                  stroke="#00A88F"
                  strokeWidth="24"
                  strokeLinecap="round"
                />
                <path
                  d="M310 230 Q300 212 296 196"
                  fill="none"
                  stroke="#A8683F"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                <circle cx="295" cy="190" r="10" fill="#B8754B" />
                <path
                  d="M290 184 L234 128"
                  stroke="#FFB020"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <circle cx="232" cy="126" r="4" fill="#FF5A4E" />
                <path
                  d="M404 262 Q420 300 404 334"
                  fill="none"
                  stroke="#00A88F"
                  strokeWidth="24"
                  strokeLinecap="round"
                />
                <rect
                  x="378"
                  y="320"
                  width="44"
                  height="56"
                  rx="6"
                  fill="#FFF3D9"
                  transform="rotate(-8 400 348)"
                />
                <rect
                  x="378"
                  y="320"
                  width="10"
                  height="56"
                  rx="4"
                  fill="#FF5A4E"
                  transform="rotate(-8 400 348)"
                />
                <circle cx="404" cy="338" r="10" fill="#B8754B" />
              </g>

              {/* idea */}
              <g transform="translate(176 262)">
                <path
                  d="M-26 -26 l-8 -8 M0 -36 v-12 M26 -26 l8 -8 M-34 0 h-12 M34 0 h12"
                  stroke="#FFB020"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <circle cx="0" cy="0" r="20" fill="#FFE58A" />
                <path
                  d="M-9 16 h18 v8 a4 4 0 0 1 -4 4 h-10 a4 4 0 0 1 -4 -4z"
                  fill="#C9C7E0"
                />
                <path
                  d="M-6 4 l6 -8 l6 8"
                  fill="none"
                  stroke="#FFB020"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              {/* boy raising hand */}
              <g>
                <path
                  d="M136 438 Q150 380 156 318"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="22"
                  strokeLinecap="round"
                />
                <path
                  d="M154 336 Q156 316 158 302"
                  fill="none"
                  stroke="#9C6038"
                  strokeWidth="15"
                  strokeLinecap="round"
                />
                <ellipse cx="158" cy="294" rx="11" ry="13" fill="#A8683F" />
                <path
                  d="M58 560 L62 452 Q64 426 92 420 L128 420 Q156 426 158 452 L162 560Z"
                  fill="#FFFFFF"
                />
                <path d="M100 420 L110 440 L120 420" fill="#14132B" />
                <rect x="99" y="398" width="22" height="26" rx="9" fill="#9C6038" />
                <ellipse cx="110" cy="376" rx="33" ry="35" fill="#A8683F" />
                <path
                  d="M77 372 Q74 336 110 334 Q148 336 143 374 Q138 356 120 352 Q102 362 84 360 Q78 364 77 372Z"
                  fill="#1A1414"
                />
                <ellipse cx="77" cy="380" rx="6" ry="9" fill="#97592F" />
                <ellipse cx="143" cy="380" rx="6" ry="9" fill="#97592F" />
                <path
                  d="M92 368 Q98 364 104 367 M116 367 Q122 364 128 368"
                  fill="none"
                  stroke="#1A1414"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <ellipse cx="98" cy="379" rx="4" ry="5" fill="#1A1414" />
                <ellipse cx="122" cy="379" rx="4" ry="5" fill="#1A1414" />
                <circle cx="99.5" cy="377" r="1.4" fill="#fff" />
                <circle cx="123.5" cy="377" r="1.4" fill="#fff" />
                <path
                  d="M100 394 Q110 406 120 394Z"
                  fill="#fff"
                  stroke="#6E3424"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              </g>

              {/* girl with tablet */}
              <g>
                <path
                  d="M182 560 L186 466 Q188 440 214 436 L250 436 Q276 440 278 466 L282 560Z"
                  fill="#FFFFFF"
                />
                <path
                  d="M188 452 L270 520"
                  stroke="#14132B"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <rect x="221" y="414" width="22" height="26" rx="9" fill="#9C6038" />
                <path
                  d="M198 392 Q196 360 232 356 Q268 360 266 392 L268 432 Q232 444 196 432Z"
                  fill="#1A1414"
                />
                <ellipse cx="232" cy="394" rx="31" ry="34" fill="#B8754B" />
                <path
                  d="M201 388 Q200 356 232 354 Q264 356 263 388 Q256 368 236 366 Q218 376 206 376Z"
                  fill="#1A1414"
                />
                <circle cx="196" cy="378" r="10" fill="#FF5A4E" />
                <circle cx="268" cy="378" r="10" fill="#FF5A4E" />
                <path
                  d="M214 392 Q220 386 226 391 M238 391 Q244 386 250 392"
                  fill="none"
                  stroke="#1A1414"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <ellipse cx="212" cy="404" rx="6" ry="3.5" fill="#E07A6A" opacity=".45" />
                <ellipse cx="252" cy="404" rx="6" ry="3.5" fill="#E07A6A" opacity=".45" />
                <path
                  d="M222 408 Q232 418 242 408Z"
                  fill="#fff"
                  stroke="#6E3424"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              </g>

              {/* desk */}
              <rect x="-10" y="492" width="320" height="80" rx="10" fill="#FFB020" />
              <rect x="-10" y="492" width="320" height="12" rx="6" fill="#FFC85A" />
              <g transform="rotate(-10 236 478)">
                <rect x="190" y="446" width="96" height="64" rx="9" fill="#14132B" />
                <rect x="196" y="452" width="84" height="52" rx="5" fill="#F3F1FB" />
                <rect x="196" y="452" width="84" height="22" rx="5" fill="#6C4CF5" />
                <rect x="196" y="466" width="84" height="8" fill="#6C4CF5" />
                <path d="M234 457 L242 463 L234 469Z" fill="#fff" />
                <rect
                  x="202"
                  y="482"
                  width="44"
                  height="5"
                  rx="2.5"
                  fill="#14132B"
                  opacity=".7"
                />
                <rect x="202" y="492" width="60" height="4" rx="2" fill="#C9C7E0" />
              </g>
              <ellipse cx="196" cy="490" rx="11" ry="9" fill="#B8754B" />
              <ellipse cx="282" cy="476" rx="11" ry="9" fill="#B8754B" />
              <rect
                x="62"
                y="506"
                width="70"
                height="40"
                rx="4"
                fill="#fff"
                transform="rotate(4 97 526)"
              />
              <path
                d="M70 518 h52 M70 528 h40 M70 538 h48"
                stroke="#C9C7E0"
                strokeWidth="3"
                strokeLinecap="round"
                transform="rotate(4 97 526)"
              />
              <path
                d="M140 514 L176 532"
                stroke="#FF5A4E"
                strokeWidth="7"
                strokeLinecap="round"
              />

              {/* sparkles */}
              <path
                d="M300 286 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3z"
                fill="#fff"
              />
              <path
                d="M60 268 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2z"
                fill="#FFE58A"
              />
            </g>
          </svg>

          <span className="absolute left-2.5 top-[22px] flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-[#14132B] bg-white px-3.5 py-2.5 text-sm font-bold text-[#14132B] shadow-[0_5px_0_#14132B] sm:-left-3.5">
            <i className="h-2.5 w-2.5 rounded-full bg-[#FF5A4E]" />
            Online class · Mon 8:00 AM
          </span>
          <span className="absolute bottom-7 right-2.5 flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-[#14132B] bg-white px-3.5 py-2.5 text-sm font-bold text-[#14132B] shadow-[0_5px_0_#14132B] sm:-right-3.5">
            <b className="text-[20px] font-extrabold text-[#00806D]">83%</b> practice score
          </span>
        </div>
      </section>

      {/* Online Admission & Fees Payment Gate */}
      <section className="bg-[#F3F1FB]" id="admission-fees" aria-label="Admission and fees">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-6 py-9 md:grid-cols-2 md:py-11">
          <Link
            href={ROUTES.auth.register}
            className="group grid min-h-[168px] grid-cols-[auto_minmax(0,1fr)] items-center gap-5 rounded-[28px] bg-[#BDEBE1] p-6 text-[#14132B] no-underline shadow-[0_8px_0_#8CCFC1] transition duration-150 hover:-translate-y-1 hover:shadow-[0_12px_0_#8CCFC1] active:translate-y-1 xl:grid-cols-[auto_minmax(0,1fr)_auto]"
          >
            <span className="grid h-[68px] w-[68px] place-items-center rounded-[20px] bg-white text-[#00695A] sm:h-[88px] sm:w-[88px] sm:rounded-[24px]">
              <CheckSquare className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden />
            </span>
            <span className="min-w-0">
              <h2 className="text-[26px] font-extrabold leading-[1.05] text-[#14132B] sm:text-[30px]">
                Online Admission
              </h2>
              <p className="mt-2 text-base font-semibold leading-snug text-[#14132B] sm:text-[17px]">
                Fill in one form and get your student ID.
              </p>
            </span>
            <span className="col-span-full inline-flex min-h-[54px] items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#00695A] px-6 text-[17px] font-bold text-white xl:col-span-1">
              Apply Now
              <ArrowRight
                className="h-5 w-5 transition-transform group-hover:translate-x-1"
                aria-hidden
              />
            </span>
          </Link>

          <Link
            href={ROUTES.student.payments}
            className="group grid min-h-[168px] grid-cols-[auto_minmax(0,1fr)] items-center gap-5 rounded-[28px] bg-[#D6CDFF] p-6 text-[#14132B] no-underline shadow-[0_8px_0_#AFA0F2] transition duration-150 hover:-translate-y-1 hover:shadow-[0_12px_0_#AFA0F2] active:translate-y-1 xl:grid-cols-[auto_minmax(0,1fr)_auto]"
          >
            <span className="grid h-[68px] w-[68px] place-items-center rounded-[20px] bg-white text-[#4B2FCF] sm:h-[88px] sm:w-[88px] sm:rounded-[24px]">
              <Wallet className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden />
            </span>
            <span className="min-w-0">
              <h2 className="text-[26px] font-extrabold leading-[1.05] text-[#14132B] sm:text-[30px]">
                Fees Payment
              </h2>
              <p className="mt-2 text-base font-semibold leading-snug text-[#14132B] sm:text-[17px]">
                Pay online or in cash. For students and guardians.
              </p>
            </span>
            <span className="col-span-full inline-flex min-h-[54px] items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#4B2FCF] px-6 text-[17px] font-bold text-white xl:col-span-1">
              Pay Fees
              <ArrowRight
                className="h-5 w-5 transition-transform group-hover:translate-x-1"
                aria-hidden
              />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
