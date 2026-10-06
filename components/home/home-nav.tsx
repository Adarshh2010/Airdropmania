"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { useRate } from "@/components/rate-provider";
import { APP_ROUTES } from "@/lib/domain";
import { cn } from "@/lib/utils";

const links = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Calculator", href: "/#sell-usdt" },
  { label: "SWP", href: "/#swp" },
  { label: "Developers", href: "/developers" },
  { label: "Support", href: "/support" },
  { label: "FAQ", href: "/#faq" },
];

function RateChip({ className }: { className?: string }) {
  const { rate, loading } = useRate();
  return (
    <span
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-medium",
        "border-[var(--hp-line-strong)] text-[var(--hp-ink-2)]",
        className,
      )}
      aria-label="Live USDT to INR rate"
    >
      <span className="text-[var(--hp-muted)]">USDT</span>
      <span className="hp-num font-semibold text-[var(--hp-ink)]">
        {loading ? "—" : `₹${rate.toFixed(2)}`}
      </span>
    </span>
  );
}

export function HomeNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-200",
        "pt-[env(safe-area-inset-top)]",
        scrolled || open
          ? "border-b border-[var(--hp-line)] bg-[color-mix(in_srgb,var(--hp-paper)_86%,transparent)] backdrop-blur-xl"
          : "border-b border-transparent",
      )}
    >
      <nav className="hp-container flex h-16 items-center justify-between gap-3" aria-label="Main">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <BrandMark size="sm" glow={false} />
          <span className="text-[17px] font-semibold tracking-[-0.03em] text-[var(--hp-ink)]">
            AMOTCX
          </span>
        </Link>

        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="rounded-lg px-3 py-2 text-[14px] font-medium text-[var(--hp-ink-2)] transition-colors hover:text-[var(--hp-ink)]"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <RateChip className="hidden sm:inline-flex" />
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <Link href={APP_ROUTES.login} className="hidden px-2 text-[14px] font-medium text-[var(--hp-ink-2)] hover:text-[var(--hp-ink)] md:inline">
            Log in
          </Link>
          <Link href={APP_ROUTES.register} className="hp-btn hp-btn-primary !h-9 !rounded-[10px] !px-3.5 text-[14px]">
            Open app
          </Link>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="hp-mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--hp-line-strong)] text-[var(--hp-ink)] lg:hidden"
          >
            {open ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </nav>

      {open && (
        <div
          id="hp-mobile-menu"
          className="hp-ticker-in h-[calc(100svh-4rem)] overflow-y-auto border-t border-[var(--hp-line)] bg-[var(--hp-paper)] lg:hidden"
        >
          <div className="hp-container flex flex-col pb-10 pt-4">
            <ul>
              {links.map((link) => (
                <li key={link.href} className="border-b border-[var(--hp-line)]">
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between py-4 text-[22px] font-semibold tracking-[-0.03em] text-[var(--hp-ink)]"
                  >
                    {link.label}
                    <ArrowRight className="h-5 w-5 text-[var(--hp-muted)]" />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex items-center justify-between">
              <RateChip />
              <ThemeToggle />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Link href={APP_ROUTES.login} onClick={() => setOpen(false)} className="hp-btn hp-btn-ghost">
                Log in
              </Link>
              <Link href={APP_ROUTES.register} onClick={() => setOpen(false)} className="hp-btn hp-btn-primary">
                Create account
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
