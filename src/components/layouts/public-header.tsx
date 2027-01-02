"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { ROUTES } from "@/constants";
import { Logo } from "@/components/shared";
import { PublicAuthActions } from "@/components/layouts/public-auth-actions";
import { SubjectsMegaMenu, SubjectsMobileMenu } from "@/components/layouts/subjects-mega-menu";
import { cn } from "@/utils";

const NAV_ITEMS = [
  { title: "Regular Courses", href: "/subjects" },
  { title: "Crash Courses", href: ROUTES.courses },
  { title: "Live Classes", href: "/#live" },
  { title: "Admission", href: ROUTES.auth.register },
  { title: "Tuition Fees", href: ROUTES.student.payments },
] as const;

function isLinkActive(pathname: string, href: string): boolean {
  if (href === ROUTES.home) {
    return pathname === ROUTES.home;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function PublicHeaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams?.toString() ?? "";
  const [mobileOpen, setMobileOpen] = useState(false);

  const closeMobileMenu = () => setMobileOpen(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#ECEAF5] bg-white">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:gap-6 lg:py-4 xl:gap-8 2xl:max-w-[1440px] min-[2000px]:max-w-[1680px]">
        {/* Left: Brand Logo */}
        <div className="flex h-full shrink-0 items-center">
          <Logo className="shrink-0 bg-transparent" />
        </div>

        {/* Center: Navigation Links with Regular Courses MegaMenu */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-x-4 gap-y-1 font-semibold lg:flex xl:gap-x-6"
        >
          {NAV_ITEMS.map((item) => {
            if (item.title === "Regular Courses") {
              return (
                <SubjectsMegaMenu
                  key={item.title}
                  pathname={pathname}
                  search={search}
                  label="Regular Courses"
                />
              );
            }

            const active = isLinkActive(pathname, item.href);
            return (
              <Link
                key={item.title}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap py-2.5 text-[16px] font-semibold leading-normal transition-[box-shadow,color] duration-150",
                  active
                    ? "text-[#14132B] shadow-[inset_0_-3px_0_#FF5A4E]"
                    : "text-[#14132B] hover:text-[#6C4CF5]"
                )}
              >
                {item.title}
              </Link>
            );
          })}
        </nav>

        {/* Right side: Auth Actions & Mobile Toggle */}
        <div className="flex shrink-0 items-center gap-2.5">
          <PublicAuthActions />

          {/* Mobile hamburger toggle */}
          <button
            type="button"
            className="inline-flex h-[46px] w-[46px] cursor-pointer items-center justify-center rounded-[14px] border-2 border-[#14132B] bg-white text-[#14132B] transition-colors hover:bg-[#F3F1FB] lg:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? (
              <X className="h-6 w-6 stroke-[2.4]" aria-hidden />
            ) : (
              <Menu className="h-6 w-6 stroke-[2.4]" aria-hidden />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Close menu overlay"
            className="fixed inset-0 top-[68px] z-40 bg-[#14132B]/20 lg:hidden"
            onClick={closeMobileMenu}
          />

          <div
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="fixed inset-x-0 top-[68px] z-50 flex max-h-[calc(100dvh-68px)] flex-col overflow-auto border-b border-[#ECEAF5] bg-white shadow-xl lg:hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="mx-auto flex w-full max-w-[1280px] flex-col px-4 pt-3.5 sm:px-6"
            >
              {NAV_ITEMS.map((item) => {
                if (item.title === "Regular Courses") {
                  return (
                    <div key={item.title} className="border-b border-[#ECEAF5] py-1">
                      <SubjectsMobileMenu
                        pathname={pathname}
                        search={search}
                        onNavigate={closeMobileMenu}
                      />
                    </div>
                  );
                }

                const active = isLinkActive(pathname, item.href);
                return (
                  <Link
                    key={item.title}
                    href={item.href}
                    onClick={closeMobileMenu}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "border-b border-[#ECEAF5] px-1 py-3.5 text-[16px] font-semibold transition-colors duration-150",
                      active
                        ? "text-[#D93A2E]"
                        : "text-[#14132B] hover:text-[#6C4CF5]"
                    )}
                  >
                    {item.title}
                  </Link>
                );
              })}
            </nav>

            <div className="mx-auto w-full max-w-[1280px] bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3.5 sm:px-6">
              <PublicAuthActions mobile onNavigate={closeMobileMenu} />
            </div>
          </div>
        </>
      )}
    </header>
  );
}

export function PublicHeader() {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-50 h-16 border-b border-slate-200 bg-white lg:h-[4.5rem]" />
      }
    >
      <PublicHeaderInner />
    </Suspense>
  );
}
