import Link from "next/link";
import { ArrowRight, Headphones } from "lucide-react";
import { ExpandOnScroll } from "@/components/home/motion";
import { APP_ROUTES } from "@/lib/domain";
import { TELEGRAM_SUPPORT_URL } from "@/lib/support-links";
import { HeroPhone } from "@/components/home/hero-phone";

/* ───────────────────────── Hero ───────────────────────── */

export function HomeHero() {
  return (
    <section id="home" className="relative overflow-hidden pb-16 pt-28 sm:pb-24 sm:pt-36 lg:pb-28">
      <div className="hp-container grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10">
        <div>
          <h1 className="hp-display hp-rise text-[2.9rem] text-[var(--hp-ink)] sm:text-[4.25rem] lg:text-[5.1rem]">
            USDT &amp; USDC
            <br />
            <span className="text-[var(--hp-brand)]">off-ramp to INR.</span>
          </h1>

          <p className="hp-lede hp-rise hp-rise-2 mt-6 max-w-[30rem] text-[17px] sm:text-[19px]">
            See your rate upfront. Get rupees in your bank, UPI or cash deposit.
          </p>

          <div className="hp-rise hp-rise-3 mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href={APP_ROUTES.register} className="hp-btn hp-btn-primary w-full sm:w-auto">
              Start settlement
              <ArrowRight className="hp-arrow h-4 w-4" />
            </Link>
            <Link
              href={TELEGRAM_SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hp-btn hp-btn-ghost w-full sm:w-auto"
            >
              <Headphones className="h-4 w-4" />
              Talk to support
            </Link>
          </div>

        </div>

        <div className="hp-rise hp-rise-2 relative">
          <div
            className="pointer-events-none absolute inset-x-6 top-10 bottom-0 rounded-[48px] bg-[var(--hp-brand-soft)] dark:bg-[var(--hp-sunken)] sm:inset-x-10"
            aria-hidden
          />
          <div className="relative py-6">
            <HeroPhone />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Reviews ───────────────────────── */

const reviews = [
  {
    name: "Rajesh K.",
    location: "Mumbai",
    text: "Settlement is consistently on time, and the rate is clear before I fund my wallet.",
    amount: "₹2.5L+ converted",
  },
  {
    name: "Priya S.",
    location: "Bangalore",
    text: "The process feels transparent. Manual verification makes large transfers feel safer.",
    amount: "₹1.8L+ converted",
  },
  {
    name: "Amit D.",
    location: "Delhi",
    text: "Quick and professional. Support resolved my issue without making the process stressful.",
    amount: "₹4L+ converted",
  },
  {
    name: "Sneha R.",
    location: "Hyderabad",
    text: "The calculator shows exactly what I receive before I transfer. No surprises.",
    amount: "₹75K+ converted",
  },
];

export function HomeReviews() {
  return (
    <section id="support" className="scroll-mt-20 py-20 sm:py-28">
      <div className="hp-container">
        <div className="hp-reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="hp-kicker">What clients say</p>
            <h2 className="hp-title mt-4 text-[2.1rem] text-[var(--hp-ink)] sm:text-[3rem]">Trusted by repeat clients.</h2>
          </div>
          <p className="text-[14px] text-[var(--hp-muted)]">OTC clients across India</p>
        </div>

        <ul className="hp-rail -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {reviews.map((review) => (
            <li
              key={review.name}
              className="hp-reveal-scale hp-card flex w-[82%] shrink-0 snap-start flex-col rounded-3xl p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg sm:w-auto"
            >
              <p className="text-[13px] font-semibold tracking-[0.12em] text-[var(--hp-accent)]" aria-label="5 out of 5">
                ★★★★★
              </p>
              <blockquote className="mt-4 flex-1 text-[17px] font-medium leading-[1.5] tracking-[-0.015em] text-[var(--hp-ink)]">
                &ldquo;{review.text}&rdquo;
              </blockquote>
              <div className="mt-6 flex items-center justify-between pt-4">
                <div>
                  <p className="text-[14px] font-semibold text-[var(--hp-ink)]">{review.name}</p>
                  <p className="text-[12px] text-[var(--hp-muted)]">{review.location}</p>
                </div>
                <p className="hp-num text-[12px] font-semibold text-[var(--hp-brand)]">{review.amount}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────────────────── Final call to action — Kiro-style scroll zoom ───────────────────────── */

export function HomeFinalCta() {
  return (
    <section className="pb-20 sm:pb-28">
      <ExpandOnScroll>
        <div className="hp-cta-box relative mx-auto max-w-[80rem] overflow-hidden px-6 py-16 text-center sm:px-10 sm:py-24">
          <div className="hp-cta-inner relative">
            <h2 className="hp-title mx-auto max-w-2xl text-[2.25rem] sm:text-[3.6rem]">
              Your next settlement starts with one order.
            </h2>
            <p className="mx-auto mt-5 max-w-md text-[16px] leading-[1.6] opacity-80">
              See the live rate upfront, deposit on any of 5 networks, and receive INR to UPI, bank or CDM.
            </p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href={APP_ROUTES.register} className="hp-btn hp-cta-primary w-full hover:opacity-95 sm:w-auto">
                Start settlement
                <ArrowRight className="hp-arrow h-4 w-4" />
              </Link>
              <Link href="/#sell-usdt" className="hp-btn hp-cta-secondary w-full sm:w-auto">
                Check today&apos;s rate
              </Link>
            </div>
          </div>
        </div>
      </ExpandOnScroll>
    </section>
  );
}
