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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { ReferralSync } from "@/components/referral-sync";
import { MARKETING_BASE_URL } from "@/lib/domain";

const navItems = [
  { name: "Dashboard",       href: "/dashboard",        icon: LayoutDashboard },
  { name: "Wallet",          href: "/wallet",           icon: Wallet          },
  { name: "Withdraw",        href: "/create-order",     icon: PlusCircle      },
  { name: "SWP",             href: "/swp",              icon: Repeat2         },
  { name: "Transactions",    href: "/transactions",     icon: History         },
  { name: "Referrals",       href: "/referrals",        icon: Gift            },
  { name: "Payment Methods", href: "/payment-methods",  icon: CreditCard      },
  { name: "Profile",         href: "/profile",          icon: User            },
  { name: "Support",         href: "/support",          icon: Headphones      },
  { name: "How It Works",    href: "/how-it-works",     icon: BookOpenText    },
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
      href={guideHrefForPath(pathname)}
      className="premium-tap fixed right-4 top-[64px] z-30 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] text-sidebar-foreground/60 shadow-[0_12px_34px_-28px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-all duration-200 hover:scale-[1.02] hover:text-sidebar-foreground active:scale-[0.985] lg:right-6 lg:top-[86px]"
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
  const router   = useRouter();
  const user     = useDashboardUser();

  const handleLogout = async () => {
    await signOut();
    router.refresh();
    router.push("/login");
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
          <span className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--sidebar-foreground)]">
            AMOTCX
          </span>
        </Link>
      </div>

      {/* Divider */}
      <div className="mx-5 mb-4 h-px bg-gradient-to-r from-transparent via-[var(--sidebar-border)] to-transparent opacity-70" />

      {/* Nav label */}
      <p className="px-5 mb-2 text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--sidebar-foreground)]/30">
        Navigation
      </p>

      {/* Nav */}
      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          const isNavigating = navigatingHref === item.href && !isActive;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => onNavClick?.(item.href)}
              className={[
                "premium-tap relative flex min-h-11 items-center gap-3 rounded-2xl px-3 text-[13px] font-medium",
                "transition-all duration-150 outline-none transform-gpu group",
                "active:scale-[0.982]",
                isActive
                  ? "text-[var(--sidebar-foreground)]"
                  : "text-[var(--sidebar-foreground)]/55 hover:text-[var(--sidebar-foreground)] hover:translate-x-[2px]",
                isNavigating ? "translate-x-[2px] text-[var(--sidebar-foreground)]" : "",
              ].join(" ")}
              style={
                isActive
                  ? {
                      background:
                        "linear-gradient(to right, oklch(0.98 0 0 / 0.10), oklch(0.98 0 0 / 0.04))",
                      boxShadow:
                        "inset 0 0 0 1px oklch(0.98 0 0 / 0.10), 0 1px 4px oklch(0 0 0 / 0.12)",
                    }
                  : isNavigating
                  ? { background: "var(--dashboard-navigating)" }
                  : {}
              }
            >
              {/* Active left accent */}
              {isActive && (
                <span
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[18px] rounded-r-full"
                  style={{
                    background: "var(--sidebar-primary)",
                    boxShadow: "0 0 6px oklch(0.52 0.15 145 / 0.34)",
                  }}
                  aria-hidden
                />
              )}

              <item.icon
                className={[
                  "w-[15px] h-[15px] flex-shrink-0 transition-all duration-150",
                  isActive
                    ? "text-sidebar-primary"
                    : "text-[var(--sidebar-foreground)]/35 group-hover:text-[var(--sidebar-foreground)]/65",
                ].join(" ")}
              />
              <span className="leading-none tracking-[-0.01em]">{item.name}</span>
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
              background: "linear-gradient(135deg, oklch(0.52 0.15 145 / 0.18) 0%, oklch(0.52 0.15 145 / 0.10) 100%)",
              border: "1px solid var(--dashboard-border-soft)",
            }}
          >
            <span className="text-emerald-700 text-[11px] font-bold leading-none">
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
          className="w-full flex items-center gap-2.5 px-3 py-[9px] rounded-xl text-[12.5px] font-medium text-[var(--sidebar-foreground)]/45 hover:text-[var(--sidebar-foreground)]/80 hover:bg-[var(--sidebar-accent)] transition-all duration-150 group tracking-[-0.01em]"
        >
          <LogOut className="w-[13px] h-[13px] flex-shrink-0 group-hover:text-[var(--sidebar-foreground)]/65 transition-colors" />
          Sign out
        </button>
      </div>
    </div>
  );
}

/* ─── Mobile drawer ───────────────────────────────────────────────────────── */
function MobileDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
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
        className="lg:hidden fixed inset-0 z-40 transition-[opacity,backdrop-filter] duration-300"
        style={{
          pointerEvents: open ? "auto" : "none",
          opacity: open ? 1 : 0,
          backgroundColor: "rgba(8,16,12,0.40)",
          backdropFilter: open ? "blur(4px)" : "blur(0px)",
        }}
        aria-hidden
      />

      {/* Drawer panel */}
      <aside
        className="lg:hidden fixed inset-y-0 left-0 z-50 w-[270px] flex flex-col overflow-hidden"
        style={{
          transform: open ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 0.26s cubic-bezier(0.32, 0, 0.15, 1)",
          background: "var(--dashboard-shell)",
          backdropFilter: "blur(28px) saturate(200%)",
          WebkitBackdropFilter: "blur(28px) saturate(200%)",
          borderRight: "1px solid var(--dashboard-border-soft)",
          boxShadow: "var(--dashboard-shadow)",
        }}
      >
        <SidebarContent onNavClick={() => onClose()} />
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
  const shouldReduceMotion = useReducedMotion();

  const pathname = usePathname();
  const prevPath = useRef(pathname);

  useEffect(() => {
    if (prevPath.current !== pathname) {
      prevPath.current = pathname;
      setIsSidebarOpen(false);
      setNavigatingHref(null);
    }
  }, [pathname]);

  const handleNavClick = (href: string) => {
    if (href !== pathname) setNavigatingHref(href);
    setIsSidebarOpen(false);
  };

  return (
    <DashboardUserProvider>
      <div
        className="min-h-screen flex overflow-x-hidden"
        style={{ background: "var(--dashboard-bg)" }}
      >
        <ReferralSync />

      {/* Progress bar */}
      <div
        className={`fixed left-0 right-0 top-0 z-[70] h-[2px] origin-left transition-transform duration-500 ease-out ${
          navigatingHref ? "scale-x-100" : "scale-x-0"
        }`}
        style={{
          background: "var(--sidebar-primary)",
          boxShadow: "0 0 8px oklch(0.52 0.15 145 / 0.42)",
        }}
      />

      {/* Background atmosphere — desktop only */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 hidden lg:block"
        style={{
          background:
            "radial-gradient(ellipse 800px 600px at 75% 10%, oklch(0.50 0.02 260 / 0.08) 0%, transparent 65%)," +
            "radial-gradient(ellipse 600px 400px at 15% 85%, oklch(0.40 0.01 260 / 0.06) 0%, transparent 65%)",
        }}
      />

      {/* ── Desktop sidebar ─────────────────────────────────────────────── */}
      <aside
        className="hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 w-52"
        style={{
          background: "var(--dashboard-shell)",
          backdropFilter: "blur(28px) saturate(180%)",
          WebkitBackdropFilter: "blur(28px) saturate(180%)",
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
          backdropFilter: "blur(24px) saturate(180%)",
          WebkitBackdropFilter: "blur(24px) saturate(180%)",
          borderBottom: "1px solid var(--dashboard-border-soft)",
          boxShadow: "var(--dashboard-topbar-shadow)",
        }}
      >
        <Link href={MARKETING_BASE_URL} className="flex items-center gap-2.5 group">
          <BrandMark size="sm" />
          <span
            className="text-[14px] font-semibold tracking-[-0.025em] text-[var(--sidebar-foreground)]"
            style={{ fontFamily: "var(--font-serif, 'Georgia', serif)" }}
          >
            AMOTCX
          </span>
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
              className="transition-all duration-200"
              style={{ opacity: isSidebarOpen ? 0 : 1, position: "absolute" }}
            >
              <Menu className="w-[17px] h-[17px]" />
            </span>
            <span
              className="transition-all duration-200"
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
      />

      <PageGuideButton />

      {/* ── Main content ────────────────────────────────────────────────── */}
      <main className="relative z-10 flex-1 min-w-0 lg:ml-52 flex flex-col min-h-screen">
        <div className="pt-[54px] lg:pt-0 flex-1 flex min-w-0 flex-col">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={pathname}
              className="flex-1 w-full min-w-0 max-w-[1160px] mx-auto px-0 will-change-transform"
              initial={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: 10, scale: 0.997, filter: "blur(4px)" }
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }
              }
              exit={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: -6, scale: 0.998, filter: "blur(2px)" }
              }
              transition={{
                duration: shouldReduceMotion ? 0 : 0.22,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      </div>
    </DashboardUserProvider>
  );
}
