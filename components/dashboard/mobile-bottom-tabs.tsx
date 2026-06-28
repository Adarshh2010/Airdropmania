"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Wallet, PlusCircle, History, Menu } from "lucide-react";

interface MobileBottomTabsProps {
  onMenuClick: () => void;
  isMenuOpen: boolean;
}

export function MobileBottomTabs({ onMenuClick, isMenuOpen }: MobileBottomTabsProps) {
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const handleResize = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      const isKeyboardOpen = window.innerHeight - vv.height > 150;
      setIsVisible(!isKeyboardOpen);
    };
    const vv = window.visualViewport;
    vv.addEventListener("resize", handleResize);
    return () => vv.removeEventListener("resize", handleResize);
  }, []);

  if (!isVisible) return null;

  const tabs = [
    { name: "Home", href: "/dashboard", icon: LayoutDashboard },
    { name: "Wallet", href: "/wallet", icon: Wallet },
    { name: "Sell", href: "/create-order", icon: PlusCircle, isFab: true },
    { name: "History", href: "/transactions", icon: History },
    { name: "Menu", onClick: onMenuClick, icon: Menu, isActive: isMenuOpen },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-4 left-4 right-4 z-50 rounded-[2rem] border border-[var(--glass-border)] backdrop-blur-2xl shadow-2xl transition-transform duration-200"
      style={{
        background: "var(--dashboard-shell-soft)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
      role="navigation"
      aria-label="Mobile Navigation"
    >
      <div className="flex items-center justify-between px-4 py-2.5">
        {tabs.map((tab) => {
          const isCurrentActive = tab.isActive !== undefined 
            ? tab.isActive 
            : (pathname === tab.href || (tab.href && tab.href !== "/dashboard" && pathname?.startsWith(tab.href)));
          const Icon = tab.icon;

          if (tab.isFab) {
            return (
              <Link
                key={tab.name}
                href={tab.href}
                prefetch={true}
                className="relative flex flex-col items-center justify-center -mt-6 active:scale-90 transition-all duration-150 touch-manipulation"
                aria-label={tab.name}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sidebar-primary text-white shadow-[0_8px_24px_-8px_var(--sidebar-primary)] ring-4 ring-[var(--dashboard-bg)]">
                  <Icon className="h-6 w-6" strokeWidth={2.5} />
                </div>
              </Link>
            );
          }

          const content = (
            <span className="flex flex-col items-center gap-1.5 active:scale-95 transition-all duration-150 touch-manipulation">
              <span
                className={`relative flex h-9 w-9 items-center justify-center rounded-2xl transition-all duration-200 ${
                  isCurrentActive
                    ? "bg-sidebar-primary/10 text-sidebar-primary"
                    : "text-[var(--sidebar-foreground)]/40 hover:text-[var(--sidebar-foreground)]/70"
                }`}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={isCurrentActive ? 2.5 : 2} />
              </span>
              <span
                className={`text-[9px] font-bold tracking-wide transition-colors duration-200 ${
                  isCurrentActive ? "text-sidebar-primary" : "text-[var(--sidebar-foreground)]/40"
                }`}
              >
                {tab.name}
              </span>
            </span>
          );

          if (tab.onClick) {
            return (
              <button
                key={tab.name}
                type="button"
                onClick={tab.onClick}
                className="flex flex-1 flex-col items-center justify-center outline-none touch-manipulation"
                aria-label={tab.name}
              >
                {content}
              </button>
            );
          }

          return (
            <Link
              key={tab.name}
              href={tab.href!}
              prefetch={true}
              className="flex flex-1 flex-col items-center justify-center outline-none touch-manipulation"
              aria-label={tab.name}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
