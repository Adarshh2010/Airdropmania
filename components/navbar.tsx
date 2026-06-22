"use client";

/**
 * Navbar remains a client component for scroll + mobile menu state.
 * Removed: Framer Motion (header/menu), 5s setInterval fake rate ticker (constant wakeups + re-renders).
 */
import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X, Activity, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRate } from "@/components/rate-provider";
import { BrandMark } from "@/components/brand-mark";
import { BrandWordmark } from "@/components/brand-wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { APP_ROUTES } from "@/lib/domain";

const navItems = [
  { label: "Home", href: "/#home" },
  { label: "Features", href: "/#features" },
  { label: "Transactions", href: "/transactions" },
  { label: "Calculator", href: "/#sell-usdt" },
  { label: "Developers", href: "/developers" },
  { label: "Support", href: "/#support" },
  { label: "FAQ", href: "/#faq" },
  { label: "Contact", href: "/#contact" },
];

export function Navbar() {
  const { rate, loading: rateLoading } = useRate();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-[9999] border-b transition-colors duration-200 ${
        isScrolled ? "border-border/80 bg-background/94 backdrop-blur-md" : "border-transparent bg-background/76 backdrop-blur-sm"
      }`}
    >
      <nav className="max-w-[108rem] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <Link href="/" className="flex items-center gap-2.5 group">
            <BrandMark size="lg" />
            <BrandWordmark className="hidden text-xl font-extrabold tracking-[-0.02em] text-foreground sm:block" />
          </Link>

          <div className="hidden xl:flex items-center gap-2 rounded-[2rem] border border-border/80 bg-background/86 px-4 py-2 shadow-sm backdrop-blur-md">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full px-4 py-2 text-sm font-bold text-foreground/70 transition-colors duration-200 hover:bg-secondary hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="hidden lg:flex items-center gap-3">
            <ThemeToggle />
            <div className="flex items-center gap-2.5 rounded-full bg-background/86 px-4 py-2 shadow-sm ring-1 ring-border/70">
              <span className="relative flex size-2.5">
                <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
              </span>
              <Activity className="w-4 h-4 text-accent" />
              {rateLoading ? (
                <span className="h-4 w-12 animate-pulse rounded bg-muted" />
              ) : (
                <span className="text-sm font-semibold text-muted-foreground">
                  ₹{rate.toFixed(2)}
                </span>
              )}
            </div>
            <Link href={APP_ROUTES.dashboard}>
              <Button size="sm" className="h-12 rounded-2xl bg-sidebar-primary px-6 text-base font-bold text-white shadow-lg shadow-sidebar-primary/20 transition-all duration-200 hover:bg-sidebar-primary/90 dark:bg-[#38bdf8] dark:text-[#041019] dark:shadow-[#38bdf8]/18 dark:hover:bg-[#7dd3fc]">
                Open App
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <div className="flex lg:hidden items-center gap-1.5">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/80 text-xs shadow-sm ring-1 ring-border/70 dark:bg-white/10 dark:ring-white/10">
              <span className="w-1.5 h-1.5 rounded-full bg-accent opacity-90" />
              {rateLoading ? (
                <span className="h-3.5 w-10 animate-pulse rounded bg-muted" />
              ) : (
                <span className="font-semibold">
                  {"\u20B9"}
                  {rate.toFixed(2)}
                </span>
              )}
            </div>
            <ThemeToggle />
            <Link href={APP_ROUTES.dashboard}>
              <Button
                size="sm"
                className="h-9 rounded-xl bg-sidebar-primary px-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-sidebar-primary/90 dark:bg-[#38bdf8] dark:text-[#041019] dark:hover:bg-[#7dd3fc]"
              >
                Open
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-expanded={isMobileMenuOpen}
              aria-label="Toggle menu"
              className="rounded-lg bg-white/70 shadow-sm ring-1 ring-border/60"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>
      </nav>

      {isMobileMenuOpen ? (
        <>
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setIsMobileMenuOpen(false)}
            className="mobile-menu-backdrop fixed inset-0 z-[9998] bg-[#f8f6ff]/96 backdrop-blur-xl dark:bg-[#03070c]/94 lg:hidden"
          />
          <div className="mobile-menu-panel fixed inset-x-0 top-0 z-[10000] min-h-[100svh] overflow-y-auto bg-[linear-gradient(180deg,#fbfbff_0%,#f4f2ff_100%)] px-8 py-10 text-[#111814] shadow-[0_28px_90px_-42px_rgba(20,35,45,0.65)] dark:bg-[linear-gradient(180deg,#0c1219_0%,#03070c_100%)] dark:text-[#eef3f8] dark:shadow-[0_28px_90px_-42px_rgba(0,0,0,0.9)] lg:hidden">
            <div className="mx-auto flex max-w-sm items-center justify-between pb-8">
              <p className="font-display text-[1.7rem] font-extrabold tracking-[-0.04em] text-sidebar-primary">Menu</p>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-full bg-[#ffffff] p-2.5 text-[#111814] shadow-sm ring-1 ring-[#111814]/10 transition-colors hover:bg-[#f1f0ff] dark:bg-white/10 dark:text-[#eef3f8] dark:ring-white/10 dark:hover:bg-white/15"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="mx-auto max-w-sm divide-y divide-[#111814]/18 border-y border-[#111814]/18 dark:divide-white/12 dark:border-white/12">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="mobile-menu-item flex items-center justify-between py-5 font-display text-[1.35rem] font-extrabold tracking-[-0.035em] text-[#111814] transition-colors hover:text-sidebar-primary dark:text-[#eef3f8] dark:hover:text-[#8fb5c9]"
                >
                  {item.label}
                  <ArrowRight className="h-5 w-5 text-[#111814]/35 dark:text-white/36" />
                </Link>
              ))}
            </div>

            <div className="mx-auto max-w-sm pt-8">
              <Link
                href={APP_ROUTES.dashboard}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <Button className="h-14 w-full rounded-lg bg-sidebar-primary text-lg font-extrabold text-white shadow-lg shadow-sidebar-primary/20 hover:bg-sidebar-primary/90 dark:bg-[#38bdf8] dark:text-[#041019] dark:hover:bg-[#7dd3fc]">
                  Open App
                  <ArrowRight className="h-5 w-5" />
                </Button>
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </header>
  );
}
