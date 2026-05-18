"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/auth";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import {
  LayoutDashboard,
  PlusCircle,
  History,
  CreditCard,
  User,
  Headphones,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const navItems = [
  { name: "Dashboard",          href: "/dashboard",                  icon: LayoutDashboard },
  { name: "Create Order",       href: "/dashboard/create-order",     icon: PlusCircle      },
  { name: "Transactions",       href: "/dashboard/transactions",     icon: History         },
  { name: "Payment Methods",    href: "/dashboard/payment-methods",  icon: CreditCard      },
  { name: "Profile",            href: "/dashboard/profile",          icon: User            },
  { name: "Support",            href: "/dashboard/support",         icon: Headphones      },
];

/* ─── Sidebar content (shared between desktop + mobile) ───────────────────── */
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

  useEffect(() => {
    navItems.forEach((item) => router.prefetch(item.href));
  }, [router]);

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-[var(--sidebar-border)]">
        <Link
          href="/"
          className="flex items-center gap-2.5 group"
          onClick={() => onNavClick?.("/")}
        >
          <div className="w-8 h-8 rounded-[10px] bg-[var(--sidebar-primary)] flex items-center justify-center shadow-md shadow-[var(--sidebar-primary)]/25 transition-transform duration-200 group-hover:scale-105">
            <span className="text-[var(--sidebar-primary-foreground)] font-bold text-sm leading-none">
              A
            </span>
          </div>
          <span
            style={{ fontFamily: "var(--font-serif, serif)" }}
            className="text-[15px] font-semibold tracking-tight text-[var(--sidebar-foreground)]"
          >
            Airdrop Mania
          </span>
        </Link>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));

          return (
          <Link
            key={item.href}
            href={item.href}
              onClick={() => onNavClick?.(item.href)}
              className={[
                "relative flex transform-gpu items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13.5px] font-medium transition-all duration-150 outline-none active:scale-[0.985] group",
                isActive
                  ? "bg-[var(--sidebar-primary)]/[0.09] text-[var(--sidebar-primary)]"
                  : "text-[var(--sidebar-foreground)]/60 hover:bg-[var(--sidebar-accent)] hover:text-[var(--sidebar-foreground)]",
                navigatingHref === item.href && !isActive
                  ? "bg-[var(--sidebar-accent)] text-[var(--sidebar-foreground)]"
                  : "",
              ].join(" ")}
            >
              {/* Active left bar */}
              {isActive && (
                <span
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[var(--sidebar-primary)]"
                  aria-hidden
                />
              )}

              <item.icon
                className={[
                  "w-[17px] h-[17px] flex-shrink-0 transition-colors duration-150",
                  isActive
                    ? "text-[var(--sidebar-primary)]"
                    : "text-[var(--sidebar-foreground)]/45 group-hover:text-[var(--sidebar-foreground)]/75",
                ].join(" ")}
              />
              <span className="leading-none">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-3 pb-4 pt-3 border-t border-[var(--sidebar-border)] space-y-2">
        {/* User card */}
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-[10px] bg-[var(--sidebar-accent)] ring-1 ring-[var(--sidebar-border)]/60">
          <div className="w-8 h-8 rounded-full bg-[var(--sidebar-primary)]/15 flex items-center justify-center flex-shrink-0">
            <span className="text-[var(--sidebar-primary)] text-sm font-semibold leading-none">
              {user.initials || "—"}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-medium text-[var(--sidebar-foreground)] truncate leading-tight">
              {user.name || "—"}
            </p>
            <p className="text-[11px] text-[var(--sidebar-foreground)]/50 truncate leading-tight mt-0.5">
              {user.email || "—"}
            </p>
          </div>
        </div>

        {/* Secure badge */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-[10px] bg-emerald-50/80 text-[11.5px] font-medium text-emerald-700 ring-1 ring-emerald-100">
          <ShieldCheck className="h-3.5 w-3.5 flex-shrink-0" />
          Secure session active
        </div>

        {/* Logout */}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-[13px] font-medium text-[var(--sidebar-foreground)]/55 hover:text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-accent)] transition-all duration-150 group"
        >
          <LogOut className="w-[15px] h-[15px] flex-shrink-0 group-hover:text-[var(--sidebar-foreground)]/80 transition-colors" />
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
  /* Lock body scroll while open */
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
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
          backgroundColor: "rgba(0,0,0,0.35)",
          backdropFilter: open ? "blur(2px)" : "blur(0px)",
        }}
        aria-hidden
      />

      {/* Drawer panel */}
      <aside
        className="lg:hidden fixed inset-y-0 left-0 z-50 w-72 flex flex-col overflow-hidden"
        style={{
          transform: open ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 0.28s cubic-bezier(0.4, 0, 0.2, 1)",
          /* Glassmorphism */
          background: "oklch(0.99 0.004 96 / 0.92)",
          backdropFilter: "blur(20px) saturate(180%)",
          WebkitBackdropFilter: "blur(20px) saturate(180%)",
          borderRight: "1px solid oklch(0.88 0.016 96 / 0.7)",
          boxShadow: "4px 0 32px -4px rgba(15,25,30,0.18), 1px 0 0 0 oklch(0.88 0.016 96 / 0.5)",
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

  /* Close drawer on route change */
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
    <div
      className="min-h-screen flex"
      style={{
        background:
          "oklch(0.975 0.007 96)",
      }}
    >
      <div
        className={`fixed left-0 right-0 top-0 z-[70] h-0.5 origin-left bg-sidebar-primary transition-transform duration-300 ${
          navigatingHref ? "scale-x-100" : "scale-x-0"
        }`}
      />
      {/* Very subtle background glow accent — desktop only */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 hidden lg:block"
        style={{
          background:
            "radial-gradient(ellipse 680px 480px at 72% 14%, oklch(0.55 0.15 145 / 0.045) 0%, transparent 70%)," +
            "radial-gradient(ellipse 500px 350px at 18% 82%, oklch(0.55 0.15 145 / 0.03) 0%, transparent 70%)",
        }}
      />

      {/* ── Desktop sidebar ─────────────────────────────────────────────── */}
      <aside
        className="hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 w-56"
        style={{
          background: "oklch(0.99 0.004 96 / 0.88)",
          backdropFilter: "blur(24px) saturate(160%)",
          WebkitBackdropFilter: "blur(24px) saturate(160%)",
          borderRight: "1px solid oklch(0.88 0.016 96 / 0.8)",
          boxShadow:
            "4px 0 24px -6px rgba(15,25,30,0.10), 1px 0 0 0 oklch(0.88 0.016 96 / 0.5)",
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
          background: "oklch(0.99 0.004 96 / 0.90)",
          backdropFilter: "blur(20px) saturate(160%)",
          WebkitBackdropFilter: "blur(20px) saturate(160%)",
          borderBottom: "1px solid oklch(0.88 0.016 96 / 0.7)",
          boxShadow: "0 1px 12px -2px rgba(15,25,30,0.08)",
        }}
      >
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[10px] bg-[var(--sidebar-primary)] flex items-center justify-center shadow-md shadow-[var(--sidebar-primary)]/25">
            <span className="text-[var(--sidebar-primary-foreground)] font-bold text-sm leading-none">
              A
            </span>
          </div>
          <span
            style={{ fontFamily: "var(--font-serif, serif)" }}
            className="text-[15px] font-semibold tracking-tight text-[var(--sidebar-foreground)]"
          >
            Airdrop Mania
          </span>
        </Link>

        {/* Hamburger — big tap target */}
        <button
          type="button"
          aria-label={isSidebarOpen ? "Close menu" : "Open menu"}
          onClick={() => setIsSidebarOpen((v) => !v)}
          className="w-10 h-10 flex items-center justify-center rounded-xl text-[var(--sidebar-foreground)]/70 hover:bg-[var(--sidebar-accent)] active:scale-95 transition-all duration-150"
        >
          {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* ── Mobile drawer ───────────────────────────────────────────────── */}
      <MobileDrawer
        open={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* ── Main content ────────────────────────────────────────────────── */}
      <main
        className="relative z-10 flex-1 lg:ml-56 flex flex-col min-h-screen"
      >
        {/* Push content below mobile header */}
        <div className="pt-14 lg:pt-0 flex-1 flex flex-col">
          {/* Max-width content wrapper */}
          <div className="flex-1 w-full max-w-[1200px] mx-auto px-0">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
