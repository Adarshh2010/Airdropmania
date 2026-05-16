"use client";

/* Perf: removed Framer Motion mobile drawer (spring physics + AnimatePresence = extra layout work each open/close). */

import { useState } from "react";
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
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const navItems = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Create Order",
    href: "/dashboard/create-order",
    icon: PlusCircle,
  },
  {
    name: "Transaction History",
    href: "/dashboard/transactions",
    icon: History,
  },
  {
    name: "Payment Methods",
    href: "/dashboard/payment-methods",
    icon: CreditCard,
  },
  {
    name: "Profile",
    href: "/dashboard/profile",
    icon: User,
  },
  {
    name: "Support",
    href: "/dashboard/support",
    icon: Headphones,
  },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useDashboardUser();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    router.refresh();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(135deg,oklch(0.985_0.006_96),oklch(0.955_0.014_96))] flex">
      <aside className="hidden lg:flex flex-col w-64 fixed inset-y-0 left-0 bg-white/80 backdrop-blur border-r border-sidebar-border shadow-[20px_0_60px_-52px_rgba(20,35,45,0.35)]">
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center shadow-lg shadow-sidebar-primary/20">
              <span className="text-sidebar-primary-foreground font-bold text-sm">
                A
              </span>
            </div>
            <span className="font-serif text-lg font-semibold text-sidebar-foreground">
              Airdrop Mania
            </span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                  isActive
                    ? "bg-sidebar-primary/10 text-sidebar-primary shadow-sm ring-1 ring-sidebar-primary/10"
                    : "text-sidebar-foreground/65 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                }`}
              >
                <item.icon className="w-5 h-5" />
                <span className="font-medium">{item.name}</span>
                {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-sidebar-accent ring-1 ring-sidebar-border/70">
            <div className="w-10 h-10 rounded-full bg-sidebar-primary/15 flex items-center justify-center">
              <span className="text-sidebar-primary font-semibold">
                {user.initials || "—"}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">
                {user.name || "—"}
              </p>
              <p className="text-xs text-sidebar-foreground/60 truncate">
                {user.email || "—"}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-xs text-emerald-700 ring-1 ring-emerald-100">
            <ShieldCheck className="h-4 w-4" />
            Secure account session
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={handleLogout}
            className="w-full mt-2 justify-start gap-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </Button>
        </div>
      </aside>

      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-16 bg-white/85 backdrop-blur border-b border-sidebar-border flex items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center">
            <span className="text-sidebar-primary-foreground font-bold text-sm">
              A
            </span>
          </div>
          <span className="font-serif text-lg font-semibold text-sidebar-foreground">
            Airdrop Mania
          </span>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="text-sidebar-foreground"
        >
          {isSidebarOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Menu className="w-5 h-5" />
          )}
        </Button>
      </div>

      {isSidebarOpen ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setIsSidebarOpen(false)}
            className="lg:hidden fixed inset-0 z-40 bg-black/50"
          />
          <aside className="lg:hidden fixed inset-y-0 left-0 z-50 w-72 bg-white flex flex-col shadow-xl transition-transform duration-200 ease-out translate-x-0">
            <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
              <Link
                href="/"
                className="flex items-center gap-2"
                onClick={() => setIsSidebarOpen(false)}
              >
                <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center">
                  <span className="text-sidebar-primary-foreground font-bold text-sm">
                    A
                  </span>
                </div>
                <span className="font-serif text-lg font-semibold text-sidebar-foreground">
                  Airdrop Mania
                </span>
              </Link>
            </div>

            <nav className="flex-1 p-4 space-y-1">
              {navItems.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" &&
                    pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsSidebarOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                      isActive
                        ? "bg-sidebar-primary/10 text-sidebar-primary"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                    }`}
                  >
                    <item.icon className="w-5 h-5" />
                    <span className="font-medium">{item.name}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="p-4 border-t border-sidebar-border">
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-sidebar-accent">
                <div className="w-10 h-10 rounded-full bg-sidebar-primary/20 flex items-center justify-center">
                  <span className="text-sidebar-primary font-semibold">
                    {user.initials || "—"}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-sidebar-foreground truncate">
                    {user.name || "—"}
                  </p>
                  <p className="text-xs text-sidebar-foreground/60 truncate">
                    {user.email || "—"}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={handleLogout}
                className="w-full mt-2 justify-start gap-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </Button>
            </div>
          </aside>
        </>
      ) : null}

      <main className="flex-1 lg:ml-64">
        <div className="pt-16 lg:pt-0 min-h-screen">{children}</div>
      </main>
    </div>
  );
}
