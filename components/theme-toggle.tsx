"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <span
        aria-hidden="true"
        className="h-9 w-[4.25rem] shrink-0 rounded-full bg-white/70 ring-1 ring-border/60"
      />
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="group relative h-9 w-[4.25rem] shrink-0 rounded-full bg-white/78 p-1 shadow-sm ring-1 ring-border/70 transition-colors duration-300 hover:bg-secondary/80 dark:bg-white/10 dark:ring-white/10 dark:hover:bg-white/15"
    >
      <span
        className={`absolute top-1 flex h-7 w-7 items-center justify-center rounded-full bg-background text-foreground shadow-sm ring-1 ring-border transition-transform duration-300 ease-out dark:bg-emerald-950 dark:text-emerald-100 dark:ring-white/10 ${
          isDark ? "translate-x-8" : "translate-x-0"
        }`}
      >
        {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
      </span>
      <span className="sr-only">{isDark ? "Dark theme active" : "Light theme active"}</span>
    </button>
  );
}
