"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { signOut } from "@/lib/auth";
import {
  DashboardUserProvider,
  useDashboardUser,
} from "@/lib/hooks/use-dashboard-user";
import {
  LayoutDashboard,
  PlusCircle,
  History,
  CreditCard,
  User,
  Headphones,
  Gift,
  Wallet,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Repeat2,
  BookOpenText,
  Info,
  ChevronRight,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { BrandWordmark } from "@/components/brand-wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { ReferralSync } from "@/components/referral-sync";
import { useRate } from "@/components/rate-provider";
import { MARKETING_BASE_URL } from "@/lib/domain";

const navItems = [
  { name: "Dashboard",       href: "/dashboard",        icon: LayoutDashboard, short: "Home"  },
  { name: "Wallet",          href: "/wallet",           icon: Wallet,          short: "Funds" },
  { name: "Withdraw",        href: "/create-order",     icon: PlusCircle,      short: "INR"   },
  { name: "SWP",             href: "/swp",              icon: Repeat2,         short: "Auto"  },
  { name: "Transactions",    href: "/transactions",     icon: History,         short: "Track" },
  { name: "Referrals",       href: "/referrals",        icon: Gift,            short: "Earn"  },
  { name: "Payment Methods", href: "/payment-methods",  icon: CreditCard,      short: "Saved" },
  { name: "Profile",         href: "/profile",          icon: User,            short: "ID"    },
  { name: "Support",         href: "/support",          icon: Headphones,      short: "Help"  },
  { name: "How It Works",    href: "/how-it-works",     icon: BookOpenText,    short: "Guide" },
];

function guideHrefForPath(pathname: string) {
  if (pathname === "/dashboard") return "/how-it-works#dashboard";
  if (pathname.startsWith("/wallet")) return "/how-it-works#wallet";
  if (pathname.startsWith("/create-order")) return "/how-it-works#withdraw";
  if (pathname.startsWith("/swp")) return "/how-it-works#swp";
  if (pathname.startsWith("/transactions")) return "/how-it-works#transactions";
  if (pathname.startsWith("/referrals")) return "/how-it-works#referrals";
  if (pathname.startsWith("/payment-methods")) return "/how-it-works#payment-methods";
  if (pathname.startsWith("/profile")) return "/how-it-works#security";
  if (pathname.startsWith("/support")) return "/how-it-works#support";
  if (pathname.startsWith("/how-it-works")) return "/how-it-works#welcome";
  return "/how-it-works#welcome";
}

function PageGuideButton() {
  const pathname = usePathname();

  return (
    <Link
      href={guideHrefForPath(pathname ?? "/dashboard")}
      className="premium-tap fixed right-4 top-[64px] z-30 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] text-sidebar-foreground/58 shadow-[0_18px_42px_-34px_rgba(0,0,0,0.58)] backdrop-blur-xl transition-all duration-200 hover:text-sidebar-foreground active:scale-[0.985] lg:right-6 lg:top-5"
      aria-label="How this works"
      title="How this works"
    >
      <span className="relative flex h-5 w-5 items-center justify-center">
        <BookOpenText className="h-4 w-4" />
        <Info className="absolute -right-1.5 -top-1.5 h-3 w-3 rounded-full bg-[var(--dashboard-panel-bg)] text-sidebar-primary" />
      </span>
      <span className="sr-only">How this works</span>
    </Link>
  );
}

/* ─── Sidebar content ─────────────────────────────────────────────────────── */
function SidebarContent({
  onNavClick,
  navigatingHref,
}: {
  onNavClick?: (href: string) => void;
  navigatingHref?: string | null;
}) {
  const pathname = usePathname();
  const currentPath = pathname ?? "/dashboard";
  const router   = useRouter();
  const user     = useDashboardUser();
  const { rate, loading: rateLoading } = useRate();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const rateLabel = rateLoading
    ? "..."
    : `₹${rate.toLocaleString("en-IN", {
        maximumFractionDigits: 2,
        minimumFractionDigits: 2,
      })}`;

  const handleLogout = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut();
      router.refresh();
      router.push("/login");
    } finally {
      window.setTimeout(() => setIsSigningOut(false), 180);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 pt-6 pb-5">
        <Link
          href={MARKETING_BASE_URL}
          className="flex items-center gap-3 group w-fit"
          onClick={() => onNavClick?.("/")}
        >
          <BrandMark size="sm" />
          <BrandWordmark className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--sidebar-foreground)]" />
        </Link>
      </div>

      <div className="mx-4 mb-3 overflow-hidden rounded-2xl border border-[var(--dashboard-border-soft)] bg-[var(--dashboard-shell-soft)] p-2.5 shadow-[0_16px_34px_-30px_rgba(18,25,32,0.34)]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--dashboard-chip-bg)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--sidebar-foreground)]/50 ring-1 ring-[var(--dashboard-chip-border)]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-50 animate-soft-pulse" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.12)]" />
            </span>
            Active
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-sidebar-primary/70">
            Live
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 rounded-[1rem] bg-[var(--dashboard-panel-bg)]/72 p-2 ring-1 ring-[var(--dashboard-chip-border)]">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--sidebar-foreground)]/42">
              USDT/INR
            </p>
          </div>
          <div className="sidebar-rate-orbit shrink-0 rounded-full p-[1px]">
            <div className="relative z-[1] rounded-full bg-[var(--dashboard-panel-bg)] px-3 py-1.5 shadow-[0_10px_22px_-20px_rgba(37,99,235,0.5)]">
              <p className="text-[15px] font-bold leading-none tracking-[-0.02em] text-[var(--sidebar-foreground)]">
                {rateLabel}
              </p>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-blue-500/70">
                INR
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Nav label */}
      <p className="px-5 mb-2 text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--sidebar-foreground)]/30">
        Navigation
      </p>

      {/* Nav */}
      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            currentPath === item.href ||
            (item.href !== "/dashboard" && currentPath.startsWith(item.href));
          const isNavigating = navigatingHref === item.href && !isActive;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.name}
              title={item.name}
              onClick={() => onNavClick?.(item.href)}
              onMouseEnter={() => router.prefetch(item.href)}
              onFocus={() => router.prefetch(item.href)}
              className={[
                "premium-tap relative flex min-h-11 items-center gap-2.5 overflow-hidden rounded-2xl px-2.5 text-[14px] font-semibold",
                "transition-all duration-150 outline-none transform-gpu group",
                "active:scale-[0.982]",
                isActive
                  ? "text-[var(--sidebar-foreground)]"
                  : "text-[var(--sidebar-foreground)]/55 hover:text-[var(--sidebar-foreground)]",
                isNavigating ? "translate-x-[2px] text-[var(--sidebar-foreground)]" : "",
              ].join(" ")}
              style={
                isActive
                  ? {
                      background: "var(--dashboard-navigating)",
                      boxShadow:
                        "inset 0 0 0 1px var(--dashboard-border-soft), 0 10px 24px -22px rgba(0,0,0,0.45)",
                    }
                  : isNavigating
                  ? { background: "var(--dashboard-navigating)" }
                  : {}
              }
            >
              {isActive && (
                <>
                  <span
                    className="absolute left-0 top-1/2 h-[22px] w-[3px] -translate-y-1/2 rounded-r-full"
                    style={{ background: "var(--sidebar-primary)" }}
                    aria-hidden
                  />
                  <span
                    className="absolute inset-y-1 right-1 w-12 rounded-2xl bg-sidebar-primary/5 blur-xl"
                    aria-hidden
                  />
                </>
              )}

              <span
                className={[
                  "relative flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl transition-all duration-150",
                  isActive
                    ? "bg-sidebar-primary/12 text-sidebar-primary ring-1 ring-sidebar-primary/18"
                    : "bg-[var(--dashboard-chip-bg)] text-[var(--sidebar-foreground)]/38 ring-1 ring-transparent group-hover:text-[var(--sidebar-foreground)]/70",
                ].join(" ")}
              >
                <item.icon className="h-[15px] w-[15px]" />
              </span>
              <span className="min-w-0 flex-1 truncate leading-none tracking-[-0.01em]">{item.short}</span>
              <ChevronRight
                className={[
                  "h-3.5 w-3.5 flex-shrink-0 transition-all duration-150",
                  isActive
                    ? "translate-x-0 text-sidebar-primary opacity-100"
                    : "-translate-x-1 text-[var(--sidebar-foreground)]/25 opacity-0 group-hover:translate-x-0 group-hover:opacity-100",
                ].join(" ")}
              />
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-3 pb-4 pt-4 space-y-2">
        {/* Divider */}
        <div className="mb-3 mx-2 h-px bg-gradient-to-r from-transparent via-[var(--sidebar-border)] to-transparent opacity-60" />

        {/* User card */}
        <div
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 hover:bg-[var(--sidebar-accent)]/80 group cursor-default"
          style={{
            background: "var(--dashboard-shell-soft)",
            border: "1px solid var(--dashboard-border-soft)",
            boxShadow: "0 1px 4px rgba(15,25,30,0.04), inset 0 1px 0 rgba(255,255,255,0.12)",
          }}
        >
          <div
            className="w-[30px] h-[30px] rounded-full flex items-center justify-center flex-shrink-0"
            style={{
              background: "linear-gradient(135deg, var(--dashboard-chip-bg), var(--dashboard-panel-bg))",
              border: "1px solid var(--dashboard-border-soft)",
            }}
          >
            <span className="text-sidebar-primary text-[11px] font-bold leading-none">
              {user.initials || "—"}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[12.5px] font-semibold text-[var(--sidebar-foreground)] truncate leading-tight tracking-[-0.01em]">
              {user.name || "—"}
            </p>
            <p className="text-[10.5px] text-[var(--sidebar-foreground)]/45 truncate leading-tight mt-0.5">
              {user.email || "—"}
            </p>
          </div>
        </div>

        {/* Secure badge */}
        <div className="flex items-center gap-2">
          <div
            className="flex min-w-0 flex-1 items-center gap-2 px-3 py-[7px] rounded-xl text-[11px] font-medium text-[var(--sidebar-foreground)]/62"
            style={{
              background: "var(--dashboard-shell-soft)",
              border: "1px solid var(--dashboard-border-soft)",
            }}
          >
            <ShieldCheck className="h-3 w-3 flex-shrink-0 text-sidebar-primary" />
            <span className="truncate tracking-[-0.01em]">Secure session</span>
          </div>
          <ThemeToggle />
        </div>

        {/* Logout */}
        <button
          type="button"
          onClick={handleLogout}
          disabled={isSigningOut}
          className="w-full flex items-center gap-2.5 px-3 py-[9px] rounded-xl text-[12.5px] font-medium text-[var(--sidebar-foreground)]/45 hover:text-[var(--sidebar-foreground)]/80 hover:bg-[var(--sidebar-accent)] transition-all duration-150 group tracking-[-0.01em] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-70"
        >
          <LogOut className="w-[13px] h-[13px] flex-shrink-0 group-hover:text-[var(--sidebar-foreground)]/65 transition-colors" />
          {isSigningOut ? "Signing out" : "Sign out"}
        </button>
      </div>
    </div>
  );
}

/* ─── Mobile drawer ───────────────────────────────────────────────────────── */
function MobileDrawer({
  open,
  onClose,
  onNavClick,
}: {
  open: boolean;
  onClose: () => void;
  onNavClick: (href: string) => void;
}) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="lg:hidden fixed inset-0 z-40 transition-[opacity,backdrop-filter] duration-200"
        style={{
          pointerEvents: open ? "auto" : "none",
          opacity: open ? 1 : 0,
          backgroundColor: "rgba(10,15,22,0.42)",
          backdropFilter: open ? "blur(4px)" : "blur(0px)",
        }}
        aria-hidden
      />

      {/* Drawer panel */}
      <aside
        className="lg:hidden fixed inset-y-0 left-0 z-50 w-[270px] flex flex-col overflow-hidden"
        style={{
          transform: open ? "translate3d(0,0,0)" : "translate3d(-100%,0,0)",
          transition: "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
          background: "var(--dashboard-shell)",
          backdropFilter: "blur(16px) saturate(165%)",
          WebkitBackdropFilter: "blur(16px) saturate(165%)",
          borderRight: "1px solid var(--dashboard-border-soft)",
          boxShadow: "var(--dashboard-shadow)",
          willChange: open ? "transform" : "auto",
        }}
      >
        <SidebarContent
          onNavClick={(href) => {
            onNavClick(href);
            onClose();
          }}
        />
      </aside>
    </>
  );
}

/* ─── Layout ─────────────────────────────────────────────────────────────── */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);
  const [lowPowerMode, setLowPowerMode] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const pathname = usePathname();
  const router = useRouter();
  const currentPath = pathname ?? "/dashboard";
  const prevPath = useRef(currentPath);
  const shouldMinimizeMotion = Boolean(shouldReduceMotion || lowPowerMode);

  useEffect(() => {
    if (prevPath.current !== currentPath) {
      prevPath.current = currentPath;
      setIsSidebarOpen(false);
      setNavigatingHref(null);
    }
  }, [currentPath]);

  useEffect(() => {
    const deviceMemory = "deviceMemory" in navigator
      ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory)
      : 0;
    const cores = navigator.hardwareConcurrency ?? 0;
    setLowPowerMode((deviceMemory > 0 && deviceMemory <= 2) || (cores > 0 && cores <= 4));
  }, []);

  useEffect(() => {
    const prefetchRoutes = () => {
      navItems
        .filter((item) => item.href !== currentPath)
        .forEach((item) => router.prefetch(item.href));
    };

    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout?: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };

    if (idleWindow.requestIdleCallback) {
      const idleId = idleWindow.requestIdleCallback(prefetchRoutes, { timeout: 2200 });
      return () => idleWindow.cancelIdleCallback?.(idleId);
    }

    const timeoutId = window.setTimeout(prefetchRoutes, 800);
    return () => window.clearTimeout(timeoutId);
  }, [currentPath, router]);

  const handleNavClick = (href: string) => {
    if (href !== currentPath) setNavigatingHref(href);
    setIsSidebarOpen(false);
  };

  return (
    <DashboardUserProvider>
      <div
        className="min-h-screen flex overflow-x-hidden"
        data-low-power={lowPowerMode ? "true" : undefined}
        style={{ background: "var(--dashboard-bg)" }}
      >
        <ReferralSync />

      {/* Progress bar */}
      <div
        className={`fixed left-0 right-0 top-0 z-[70] h-[2px] origin-left transition-transform duration-200 ease-out ${
          navigatingHref ? "scale-x-100" : "scale-x-0"
        }`}
        style={{
          background: "var(--sidebar-primary)",
          boxShadow: "0 0 8px rgb(114 190 154 / 0.22)",
        }}
      />

      {/* Background atmosphere — desktop only */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 hidden lg:block"
        style={{
          background:
            "linear-gradient(180deg, rgba(148,163,184,0.055) 0%, rgba(148,163,184,0.02) 38%, transparent 100%)",
        }}
      />

      {/* ── Desktop sidebar ─────────────────────────────────────────────── */}
      <aside
        className="hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 w-52"
        style={{
          background: "var(--dashboard-shell)",
          backdropFilter: "blur(16px) saturate(160%)",
          WebkitBackdropFilter: "blur(16px) saturate(160%)",
          borderRight: "1px solid var(--dashboard-border-soft)",
          boxShadow: "var(--dashboard-shadow)",
        }}
      >
        <SidebarContent
          navigatingHref={navigatingHref}
          onNavClick={handleNavClick}
        />
      </aside>

      {/* ── Mobile top bar ──────────────────────────────────────────────── */}
      <header
        className="lg:hidden fixed top-0 left-0 right-0 z-40 h-[54px] flex items-center justify-between px-4"
        style={{
          background: "var(--dashboard-shell)",
          backdropFilter: "blur(14px) saturate(155%)",
          WebkitBackdropFilter: "blur(14px) saturate(155%)",
          borderBottom: "1px solid var(--dashboard-border-soft)",
          boxShadow: "var(--dashboard-topbar-shadow)",
        }}
      >
        <Link href={MARKETING_BASE_URL} className="flex items-center gap-2.5 group">
          <BrandMark size="sm" />
          <BrandWordmark className="text-[14px] font-semibold tracking-[-0.025em] text-[var(--sidebar-foreground)]" />
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            aria-label={isSidebarOpen ? "Close menu" : "Open menu"}
            onClick={() => setIsSidebarOpen((v) => !v)}
              className="premium-tap flex h-11 w-11 items-center justify-center rounded-2xl text-[var(--sidebar-foreground)]/60 hover:bg-[var(--sidebar-accent)] transition-all duration-150"
            style={{ border: "1px solid var(--dashboard-border-soft)" }}
          >
            <span
              className="transition-all duration-150"
              style={{ opacity: isSidebarOpen ? 0 : 1, position: "absolute" }}
            >
              <Menu className="w-[17px] h-[17px]" />
            </span>
            <span
              className="transition-all duration-150"
              style={{ opacity: isSidebarOpen ? 1 : 0, position: "absolute" }}
            >
              <X className="w-[17px] h-[17px]" />
            </span>
          </button>
        </div>
      </header>

      {/* ── Mobile drawer ───────────────────────────────────────────────── */}
      <MobileDrawer
        open={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onNavClick={handleNavClick}
      />

      <PageGuideButton />

      {/* ── Main content ────────────────────────────────────────────────── */}
      <main className="relative z-10 flex-1 min-w-0 lg:ml-52 flex flex-col min-h-screen">
        <div className="pt-[54px] lg:pt-0 flex-1 flex min-w-0 flex-col">
          <motion.div
            key={currentPath}
            className="flex-1 w-full min-w-0 max-w-[1240px] mx-auto px-0"
            initial={
              shouldMinimizeMotion
                ? false
                : { opacity: 0.96, y: 3 }
            }
            animate={
              shouldMinimizeMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0 }
            }
            transition={{
              duration: shouldMinimizeMotion ? 0 : 0.1,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {children}
          </motion.div>
        </div>
      </main>
      </div>
    </DashboardUserProvider>
  );
}
