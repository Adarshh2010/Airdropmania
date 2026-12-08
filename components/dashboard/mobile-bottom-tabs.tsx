"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { House, Wallet, ArrowUpRight, ReceiptText, Menu } from "lucide-react";

interface MobileBottomTabsProps {
  onMenuClick: () => void;
  isMenuOpen: boolean;
}

type Tab = {
  name: string;
  icon: typeof House;
  href?: string;
  onClick?: () => void;
  isActive?: boolean;
};

export function MobileBottomTabs({ onMenuClick, isMenuOpen }: MobileBottomTabsProps) {
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const handleResize = () => setIsVisible(window.innerHeight - vv.height <= 150);
    vv.addEventListener("resize", handleResize);
    return () => vv.removeEventListener("resize", handleResize);
  }, []);

  if (!isVisible) return null;

  const tabs: Tab[] = [
    { name: "Home", href: "/dashboard", icon: House },
    { name: "Wallet", href: "/wallet", icon: Wallet },
    { name: "Sell", href: "/create-order", icon: ArrowUpRight },
    { name: "Activity", href: "/transactions", icon: ReceiptText },
    { name: "More", onClick: onMenuClick, icon: Menu, isActive: isMenuOpen },
  ];

  return (
    <nav
      className="lg:hidden fixed inset-x-0 bottom-0 z-50 border-t border-[var(--dashboard-border-soft)]"
      style={{
        background: "color-mix(in srgb, var(--dashboard-shell) 92%, transparent)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
      aria-label="Mobile navigation"
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch">
        {tabs.map((tab) => {
          const active =
            tab.isActive !== undefined
              ? tab.isActive
              : pathname === tab.href ||
                (!!tab.href && tab.href !== "/dashboard" && !!pathname?.startsWith(tab.href));
          const Icon = tab.icon;
          const inner = (
            <span className="relative flex h-full w-full flex-col items-center justify-center gap-1 transition-transform duration-150 active:scale-[0.92]">
              {active && (
                <motion.span
                  layoutId="mobile-tab-active"
                  className="absolute top-0 h-[2px] w-8 rounded-full bg-sidebar-primary"
                  transition={{ type: "spring", stiffness: 520, damping: 38 }}
                />
              )}
              <Icon
                className={`h-[22px] w-[22px] transition-colors ${active ? "text-sidebar-primary" : "text-[var(--sidebar-foreground)]/45"}`}
                strokeWidth={active ? 2.2 : 1.9}
              />
              <span
                className={`text-[11px] font-medium transition-colors ${active ? "text-[var(--sidebar-foreground)]" : "text-[var(--sidebar-foreground)]/50"}`}
              >
                {tab.name}
              </span>
            </span>
          );

          return tab.onClick ? (
            <button
              key={tab.name}
              type="button"
              onClick={tab.onClick}
              className="flex-1 touch-manipulation outline-none"
              aria-label={tab.name}
            >
              {inner}
            </button>
          ) : (
            <Link
              key={tab.name}
              href={tab.href!}
              prefetch
              className="flex-1 touch-manipulation outline-none"
              aria-current={active ? "page" : undefined}
            >
              {inner}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
