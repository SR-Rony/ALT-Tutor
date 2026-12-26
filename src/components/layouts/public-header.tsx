"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { ROUTES } from "@/constants";
import { siteConfig } from "@/config";
import { PublicAuthActions } from "@/components/layouts/public-auth-actions";
import { SubjectsMegaMenu, SubjectsMobileMenu } from "@/components/layouts/subjects-mega-menu";
import { cn } from "@/utils";

const NAV_ITEMS = [
  { title: "Curricula & Subjects", href: "/subjects" },
  { title: "Courses", href: ROUTES.courses },
  { title: "Live Classes", href: "/#live" },
  { title: "About", href: ROUTES.about },
  { title: "Help", href: ROUTES.help },
  { title: "Contact", href: ROUTES.contact },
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
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-6 py-4">
        {/* Left: Campus LMS 2x2 geometric mark + brand name */}
        <Link
          href={ROUTES.home}
          aria-label={`${siteConfig.name} home`}
          className="flex shrink-0 items-center gap-2.5 text-[#14132B] no-underline hover:text-[#14132B]"
        >
          <span className="grid grid-cols-2 gap-[3px]" aria-hidden="true">
            <i className="h-3.5 w-3.5 rounded-[4px] bg-[#FF5A4E]" />
            <i className="h-3.5 w-3.5 rounded-full bg-[#6C4CF5]" />
            <i className="h-3.5 w-3.5 rounded-full bg-[#00A88F]" />
            <i className="h-3.5 w-3.5 rounded-[4px] bg-[#FFB020]" />
          </span>
          <b className="text-[22px] font-extrabold tracking-[-0.02em] text-[#14132B] sm:text-[24px]">
            {siteConfig.name}
          </b>
        </Link>

        {/* Center: Navigation Links with Subjects MegaMenu */}
        <nav aria-label="Main navigation" className="hidden items-center gap-6 font-semibold lg:flex">
          {NAV_ITEMS.map((item) => {
            if (item.title === "Curricula & Subjects") {
              return (
                <SubjectsMegaMenu
                  key={item.title}
                  pathname={pathname}
                  search={search}
                  label="Curricula & Subjects"
                />
              );
            }

            const active = isLinkActive(pathname, item.href);
            return (
              <Link
                key={item.title}
                href={item.href}
                className={cn(
                  "py-2.5 text-[15px] font-semibold transition-[box-shadow,color] duration-150",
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
        <div className="flex shrink-0 items-center gap-3">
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
            {mobileOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Close menu overlay"
            className="fixed inset-0 top-[78px] z-40 bg-[#14132B]/20 lg:hidden"
            onClick={closeMobileMenu}
          />

          <div
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="fixed inset-x-0 top-[78px] z-50 flex max-h-[calc(100dvh-78px)] flex-col border-b border-[#ECEAF5] bg-white shadow-xl lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="mx-auto w-full max-w-[1280px] space-y-1.5 p-4">
              {NAV_ITEMS.map((item) => {
                if (item.title === "Curricula & Subjects") {
                  return (
                    <SubjectsMobileMenu
                      key={item.title}
                      pathname={pathname}
                      search={search}
                      onNavigate={closeMobileMenu}
                    />
                  );
                }

                const active = isLinkActive(pathname, item.href);
                return (
                  <Link
                    key={item.title}
                    href={item.href}
                    onClick={closeMobileMenu}
                    className={cn(
                      "flex items-center rounded-xl px-4 py-3 text-sm font-semibold transition-colors duration-150",
                      active
                        ? "bg-[#FFE9E7] text-[#D93A2E]"
                        : "text-[#14132B] hover:bg-[#F3F1FB] hover:text-[#6C4CF5]"
                    )}
                  >
                    {item.title}
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-[#ECEAF5] bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
