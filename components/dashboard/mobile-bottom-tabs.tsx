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
      // If height is significantly smaller than screen height, keyboard is probably open.
      const isKeyboardOpen = window.innerHeight - vv.height > 150;
      setIsVisible(!isKeyboardOpen);
    };

    const vv = window.visualViewport;
    vv.addEventListener("resize", handleResize);
    return () => vv.removeEventListener("resize", handleResize);
  }, []);

  const isOrderPage = pathname?.includes("create-order");
  if (!isVisible || isOrderPage) return null;

  const tabs = [
    { name: "Home", href: "/dashboard", icon: LayoutDashboard },
    { name: "Wallet", href: "/wallet", icon: Wallet },
    { name: "Sell", href: "/create-order", icon: PlusCircle, isFab: true },
    { name: "History", href: "/transactions", icon: History },
    { name: "More", onClick: onMenuClick, icon: Menu, isActive: isMenuOpen },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--dashboard-border-soft)] backdrop-blur-lg px-2 shadow-[var(--dashboard-topbar-shadow)]"
      style={{
        background: "var(--dashboard-shell)",
        paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))",
        paddingTop: "0.5rem",
      }}
      role="navigation"
      aria-label="Mobile Navigation"
    >
      <div className="mx-auto flex max-w-md items-end justify-between px-3">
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
                className="premium-tap relative flex flex-col items-center justify-center -translate-y-4"
                aria-label={tab.name}
              >
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg active:scale-95 transition-transform duration-100"
                  style={{
                    background: "var(--sidebar-primary)",
                    boxShadow: "0 8px 20px rgba(114, 190, 154, 0.4)",
                  }}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <span className="mt-1 text-[10px] font-semibold text-[var(--sidebar-foreground)]/60">
                  {tab.name}
                </span>
              </Link>
            );
          }

          const content = (
            <span className="flex flex-col items-center gap-1">
              <span
                className={`relative flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-150 ${
                  isCurrentActive
                    ? "bg-sidebar-primary/12 text-sidebar-primary ring-1 ring-sidebar-primary/18"
                    : "bg-[var(--dashboard-chip-bg)] text-[var(--sidebar-foreground)]/38"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span
                className={`text-[10px] font-semibold tracking-wide ${
                  isCurrentActive ? "text-sidebar-primary" : "text-[var(--sidebar-foreground)]/45"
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
                className="premium-tap flex flex-1 flex-col items-center justify-center py-1"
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
              className="premium-tap flex flex-1 flex-col items-center justify-center py-1"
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
