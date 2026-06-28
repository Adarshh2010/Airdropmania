"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
import { WelcomeModal } from "@/components/dashboard/welcome-modal";
import { MobileBottomTabs } from "@/components/dashboard/mobile-bottom-tabs";

const navItems = [
  { name: "Dashboard",       href: "/dashboard",        icon: LayoutDashboard, short: "Home"  },
  { name: "Wallet",          href: "/wallet",           icon: Wallet,          short: "Funds" },
  { name: "Withdraw",        href: "/create-order",     icon: PlusCircle,      short: "INR"   },
  { name: "Auto-Withdraw",   href: "/swp",              icon: Repeat2,         short: "SWP"   },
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

function PageGuideButton({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <Link
      href={guideHrefForPath(pathname ?? "/dashboard")}
      className={`premium-tap flex items-center justify-center transition-all duration-200 active:scale-[0.985] ${className || ""}`}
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
              prefetch={true}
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
                  <motion.span
                    layoutId="sidebar-active-bar"
                    className="absolute left-0 top-1/2 h-[22px] w-[3px] -translate-y-1/2 rounded-r-full"
                    style={{ background: "var(--sidebar-primary)" }}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    aria-hidden
                  />
                  <motion.span
                    layoutId="sidebar-active-glow"
                    className="absolute inset-y-1 right-1 w-12 rounded-2xl bg-sidebar-primary/5 blur-xl"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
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
  onClose,
  onNavClick,
}: {
  onClose: () => void;
  onNavClick: (href: string) => void;
}) {
  const shouldReduceMotion = useReducedMotion();

  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const drawer = drawerRef.current;
        if (!drawer) return;
        const focusable = drawer.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex="0"]'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            last.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === last) {
            first.focus();
            e.preventDefault();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <>
      {/* Backdrop */}
      <motion.div
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="lg:hidden fixed inset-0 z-40 bg-[rgba(10,15,22,0.42)] backdrop-blur-[4px]"
        aria-hidden
      />

      {/* Drawer panel with gesture drag closing */}
      <motion.aside
        drag={shouldReduceMotion ? false : "x"}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0, right: 0.5 }}
        onDragEnd={(_, info) => {
          if (info.offset.x < -60 || info.velocity.x < -300) {
            onClose();
          }
        }}
        initial={shouldReduceMotion ? { x: 0 } : { x: "-100%" }}
        animate={{ x: 0 }}
        exit={shouldReduceMotion ? { opacity: 0 } : { x: "-100%" }}
        transition={{ type: "spring", stiffness: 350, damping: 32 }}
        className="lg:hidden fixed inset-y-0 left-0 z-50 w-[270px] flex flex-col overflow-hidden"
        ref={drawerRef}
        tabIndex={-1}
        style={{
          background: "var(--dashboard-shell)",
          backdropFilter: "blur(16px) saturate(165%)",
          WebkitBackdropFilter: "blur(16px) saturate(165%)",
          borderRight: "1px solid var(--dashboard-border-soft)",
          boxShadow: "var(--dashboard-shadow)",
        }}
      >
        {/* Visual drag handle for swipe support */}
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none opacity-40">
          <div className="w-1.5 h-12 rounded-full bg-sidebar-foreground/15" />
        </div>

        <SidebarContent
          onNavClick={(href) => {
            onNavClick(href);
            onClose();
          }}
        />
      </motion.aside>
    </>
  );
}

/* ─── Layout ─────────────────────────────────────────────────────────────── */
function DashboardWelcomeModalWrapper() {
  const [showWelcome, setShowWelcome] = useState(false);
  const router = useRouter();
  const user = useDashboardUser();

  useEffect(() => {
    // Onboard check for first successful login / signup redirect
    if (document.cookie.includes("amotcx_show_welcome=1")) {
      document.cookie = "amotcx_show_welcome=; path=/; max-age=0; SameSite=Lax";
      setShowWelcome(true);
    }
  }, []);

  return (
    <AnimatePresence>
      {showWelcome && (
        <WelcomeModal
          name={user.name}
          onClose={() => setShowWelcome(false)}
          onStartSelling={() => {
            setShowWelcome(false);
            router.push("/wallet");
          }}
        />
      )}
    </AnimatePresence>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const pathname = usePathname();
  const router = useRouter();
  const currentPath = pathname ?? "/dashboard";
  const prevPath = useRef(currentPath);

  useEffect(() => {
    if (prevPath.current !== currentPath) {
      prevPath.current = currentPath;
      setIsSidebarOpen(false);
      setNavigatingHref(null);
    }
  }, [currentPath]);

  const handleNavClick = (href: string) => {
    if (href !== currentPath) setNavigatingHref(href);
    setIsSidebarOpen(false);
  };

  return (
    <DashboardUserProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[99] focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-sidebar-primary focus:ring-2 focus:ring-sidebar-primary focus:shadow-lg dark:focus:bg-[#0c1219] text-xs font-semibold"
      >
        Skip to content
      </a>
      <DashboardWelcomeModalWrapper />
      <div
        className="min-h-screen flex overflow-x-hidden"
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
        className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 flex items-center justify-between px-4"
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
          <PageGuideButton className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--dashboard-border-soft)] text-[var(--sidebar-foreground)]/60 hover:bg-[var(--sidebar-accent)] transition-all duration-150" />
        </div>
      </header>

      {/* ── Mobile drawer ───────────────────────────────────────────────── */}
      <AnimatePresence>
        {isSidebarOpen && (
          <MobileDrawer
            onClose={() => setIsSidebarOpen(false)}
            onNavClick={handleNavClick}
          />
        )}
      </AnimatePresence>

      <PageGuideButton className="hidden lg:flex fixed right-6 top-5 z-30 h-11 w-11 items-center justify-center rounded-full border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] text-sidebar-foreground/58 shadow-[0_18px_42px_-34px_rgba(0,0,0,0.58)] backdrop-blur-xl hover:text-sidebar-foreground" />

      {/* ── Main content ────────────────────────────────────────────────── */}
      <main id="main-content" className="relative z-10 flex-1 min-w-0 lg:ml-52 flex flex-col min-h-screen">
        <div className="pt-14 lg:pt-0 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0 flex-1 flex min-w-0 flex-col">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentPath}
              className="flex-1 w-full min-w-0 max-w-[1240px] mx-auto px-0"
              initial={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: 6 }
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 1, y: 0 }
              }
              exit={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: -4 }
              }
              transition={{
                duration: shouldReduceMotion ? 0 : 0.16,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <MobileBottomTabs
        onMenuClick={() => setIsSidebarOpen((v) => !v)}
        isMenuOpen={isSidebarOpen}
      />
      </div>
    </DashboardUserProvider>
  );
}
