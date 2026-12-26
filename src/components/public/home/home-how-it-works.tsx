"use client";

import Link from "next/link";
import { ArrowRight, Video } from "lucide-react";
import { ROUTES } from "@/constants";

const STEPS = [
  {
    num: "1",
    title: "Choose subjects",
    desc: "From one curriculum or several, any class.",
    bg: "#FFE9E7",
    numColor: "#D93A2E",
  },
  {
    num: "2",
    title: "Pick a plan",
    desc: "6 months saves 5%, 12 months saves 10%.",
    bg: "#EEEAFE",
    numColor: "#5B3BE8",
  },
  {
    num: "3",
    title: "Pay fees",
    desc: "Through the payment gateway, or in cash at our centre.",
    bg: "#DDF5F0",
    numColor: "#00806D",
  },
  {
    num: "4",
    title: "Start your classes",
    desc: "Start at the Centre/Online after your ID check (24 hours).",
    bg: "#FFF3D9",
    numColor: "#9A6500",
  },
];

export function HomeHowItWorks() {
  return (
    <>
      {/* Live Classes Section */}
      <section id="live" className="mt-14 bg-[#F3F1FB] py-16 md:py-20">
        <div className="mx-auto max-w-[1280px] px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-1.5 text-sm font-bold text-[#00806D]">Live Classes</p>
              <h2 className="text-[clamp(34px,4vw,52px)] font-extrabold leading-tight tracking-[-0.02em] text-[#14132B]">
                Learn with your teacher
              </h2>
              <p className="mt-2 max-w-[560px] text-base text-[#4A4866]">
                Choose a batch with the days, time and teacher that suit you. Every class
                is online, on Zoom or Google Meet. Your class link opens once your fees
                are paid and the admin has verified your ID.
              </p>
            </div>
            <Link
              href={ROUTES.student.liveClasses}
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#14132B] bg-white px-5 py-3 text-sm font-bold text-[#14132B] no-underline transition hover:bg-[#14132B] hover:text-white"
            >
              <Video className="h-4 w-4" aria-hidden />
              Join Live Classes
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Start in four steps */}
      <section className="mx-auto max-w-[1280px] px-6 py-16 md:py-20">
        <h2 className="mb-7 text-[clamp(34px,4vw,52px)] font-extrabold leading-tight tracking-[-0.02em] text-[#14132B]">
          Start in four steps
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => (
            <div
              key={step.num}
              style={{ backgroundColor: step.bg }}
              className="rounded-[24px] p-6"
            >
              <span
                style={{ color: step.numColor }}
                className="block text-[48px] font-extrabold leading-none"
              >
                {step.num}
              </span>
              <h3 className="mt-2 text-[22px] font-extrabold text-[#14132B]">
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4A4866]">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
