"use client";

import { DepositCelebration } from "@/components/dashboard/deposit-celebration";
import { WalletRealtime } from "@/components/dashboard/wallet-realtime";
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
  Lock,
  Repeat2,
  BookOpenText,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { ReferralSync } from "@/components/referral-sync";
import { useRate } from "@/components/rate-provider";
import { MARKETING_BASE_URL } from "@/lib/domain";
import { WelcomeModal } from "@/components/dashboard/welcome-modal";
import { MobileBottomTabs } from "@/components/dashboard/mobile-bottom-tabs";
import { useBackgroundDepositScan } from "@/lib/hooks/use-background-deposit-scan";

type NavItem = { name: string; href: string; icon: typeof LayoutDashboard };

const navGroups: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Overview",
    items: [{ name: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Money",
    items: [
      { name: "Wallet", href: "/wallet", icon: Wallet },
      { name: "Sell USDT", href: "/create-order", icon: PlusCircle },
      { name: "Auto-withdraw", href: "/swp", icon: Repeat2 },
      { name: "Transactions", href: "/transactions", icon: History },
    ],
  },
  {
    label: "Account",
    items: [
      { name: "Payout methods", href: "/payment-methods", icon: CreditCard },
      { name: "Referrals", href: "/referrals", icon: Gift },
      { name: "Profile", href: "/profile", icon: User },
    ],
  },
  {
    label: "Help",
    items: [
      { name: "Support", href: "/support", icon: Headphones },
      { name: "How it works", href: "/how-it-works", icon: BookOpenText },
    ],
  },
];

const navItems = navGroups.flatMap((group) => group.items);

function pageTitleForPath(pathname: string) {
  const match = navItems.find(
    (item) => pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href)),
  );
  return match?.name ?? "Dashboard";
}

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
  return "/how-it-works#welcome";
}

function PageGuideButton({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <Link
      href={guideHrefForPath(pathname ?? "/dashboard")}
      className={`premium-tap flex items-center justify-center transition-colors duration-150 ${className || ""}`}
      aria-label="How this page works"
      title="How this page works"
    >
      <BookOpenText className="h-[18px] w-[18px]" />
    </Link>
  );
}

function RateChip({ className }: { className?: string }) {
  const { rate, loading } = useRate();
  return (
    <span
      className={`inline-flex h-9 items-center gap-2 rounded-full border border-[var(--dashboard-border-soft)] bg-[var(--dashboard-panel-bg)] px-3 text-[13px] ${className ?? ""}`}
      aria-label="Live USDT to INR rate"
    >
      <span className="text-[var(--sidebar-foreground)]/50">USDT</span>
      <span className="financial-nums font-semibold text-[var(--sidebar-foreground)]">
        {loading ? "—" : `₹${rate.toFixed(2)}`}
      </span>
    </span>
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
  const router = useRouter();
  const user = useDashboardUser();
  const [isSigningOut, setIsSigningOut] = useState(false);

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
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Link
          href={MARKETING_BASE_URL}
          className="flex items-center gap-2.5"
          onClick={() => onNavClick?.("/")}
        >
          <BrandMark size="sm" glow={false} />
          <span className="text-[16px] font-semibold tracking-[-0.03em] text-[var(--sidebar-foreground)]">AMOTCX</span>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Dashboard">
        {navGroups.map((group) => (
          <div key={group.label} className="mt-4 first:mt-1">
            <p className="px-3 pb-1.5 text-[12px] font-medium text-[var(--sidebar-foreground)]/40">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  currentPath === item.href ||
                  (item.href !== "/dashboard" && currentPath.startsWith(item.href));
                const isNavigating = navigatingHref === item.href && !isActive;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={true}
                      onClick={() => onNavClick?.(item.href)}
                      onMouseEnter={() => router.prefetch(item.href)}
                      onFocus={() => router.prefetch(item.href)}
                      aria-current={isActive ? "page" : undefined}
                      className={[
                        "premium-tap relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium outline-none transition-colors duration-150",
                        isActive || isNavigating
                          ? "bg-[var(--dashboard-navigating)] text-[var(--sidebar-foreground)]"
                          : "text-[var(--sidebar-foreground)]/60 hover:bg-[var(--dashboard-navigating)]/60 hover:text-[var(--sidebar-foreground)]",
                      ].join(" ")}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="sidebar-active"
                          className="absolute inset-0 rounded-xl bg-[var(--dashboard-navigating)]"
                          transition={{ type: "spring", stiffness: 500, damping: 40 }}
                          aria-hidden
                        />
                      )}
                      <item.icon
                        className={`relative h-[18px] w-[18px] shrink-0 ${isActive ? "text-sidebar-primary" : ""}`}
                        strokeWidth={isActive ? 2.2 : 1.9}
                      />
                      <span className="relative truncate">{item.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-3 border-t border-[var(--dashboard-border-soft)] p-3">
        <div className="flex items-center gap-2.5 px-1">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sidebar-primary/10 text-[12px] font-semibold text-sidebar-primary">
            {user.initials || "—"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[var(--sidebar-foreground)]">{user.name || "—"}</p>
            <p className="truncate text-[11.5px] text-[var(--sidebar-foreground)]/50">{user.email || "—"}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isSigningOut}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--sidebar-foreground)]/50 transition-colors hover:bg-[var(--dashboard-navigating)] hover:text-[var(--sidebar-foreground)] disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between px-1">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--sidebar-foreground)]/45">
            <Lock className="h-3 w-3" />
            Secure session
          </span>
          <ThemeToggle />
        </div>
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
        className="lg:hidden fixed inset-0 z-40 bg-black/40"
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
        className="lg:hidden fixed inset-y-0 left-0 z-50 w-[288px] max-w-[86vw] flex flex-col overflow-hidden pt-[env(safe-area-inset-top)]"
        ref={drawerRef}
        tabIndex={-1}
        style={{
          background: "var(--dashboard-shell)",
          borderRight: "1px solid var(--dashboard-border-soft)",
        }}
      >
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

  useBackgroundDepositScan();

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
        style={{ background: "var(--sidebar-primary)" }}
      />

      {/* ── Desktop sidebar ─────────────────────────────────────────────── */}
      <aside
        className="hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 w-64"
        style={{
          background: "var(--dashboard-shell)",
          borderRight: "1px solid var(--dashboard-border-soft)",
        }}
      >
        <SidebarContent
          navigatingHref={navigatingHref}
          onNavClick={handleNavClick}
        />
      </aside>

      {/* ── Mobile top bar ──────────────────────────────────────────────── */}
      <header
        className="lg:hidden fixed top-0 left-0 right-0 z-40 flex h-14 items-center justify-between px-4"
        style={{
          paddingTop: "env(safe-area-inset-top)",
          height: "calc(3.5rem + env(safe-area-inset-top))",
          background: "color-mix(in srgb, var(--dashboard-shell) 88%, transparent)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          borderBottom: "1px solid var(--dashboard-border-soft)",
        }}
      >
        <Link href={MARKETING_BASE_URL} className="flex items-center gap-2.5">
          <BrandMark size="sm" glow={false} />
          <span className="text-[16px] font-semibold tracking-[-0.03em] text-[var(--sidebar-foreground)]">AMOTCX</span>
        </Link>

        <div className="flex items-center gap-2">
          <RateChip />
          <PageGuideButton className="h-9 w-9 rounded-full border border-[var(--dashboard-border-soft)] bg-[var(--dashboard-panel-bg)] text-[var(--sidebar-foreground)]/70" />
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

      {/* ── Main content ────────────────────────────────────────────────── */}
      <main className="relative z-10 flex-1 min-w-0 lg:ml-64 flex flex-col min-h-screen">
        {/* Desktop top bar */}
        <div
          className="sticky top-0 z-20 hidden h-16 items-center justify-between px-8 lg:flex"
          style={{
            background: "color-mix(in srgb, var(--dashboard-bg) 86%, transparent)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            borderBottom: "1px solid var(--dashboard-border-soft)",
          }}
        >
          <p className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--sidebar-foreground)]">
            {pageTitleForPath(currentPath)}
          </p>
          <div className="flex items-center gap-2">
            <RateChip />
            <PageGuideButton className="h-9 w-9 rounded-full border border-[var(--dashboard-border-soft)] bg-[var(--dashboard-panel-bg)] text-[var(--sidebar-foreground)]/70 hover:text-[var(--sidebar-foreground)]" />
          </div>
        </div>

        <div className="pt-[calc(3.5rem+env(safe-area-inset-top))] lg:pt-0 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-10 flex-1 flex min-w-0 flex-col">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentPath}
              className="flex-1 w-full min-w-0 max-w-[1200px] mx-auto px-0"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <DepositCelebration />
      <WalletRealtime />

      {/* Mobile Bottom Navigation */}
      <MobileBottomTabs
        onMenuClick={() => setIsSidebarOpen((v) => !v)}
        isMenuOpen={isSidebarOpen}
      />
      </div>
    </DashboardUserProvider>
  );
}
