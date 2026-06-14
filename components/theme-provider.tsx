"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type AppTheme = "light" | "dark";

type ThemeContextValue = {
  resolvedTheme: AppTheme;
  setTheme: (theme: AppTheme) => void;
};

const STORAGE_KEY = "amotcx-theme";
const DEFAULT_THEME: AppTheme = "light";
const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: AppTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

function readCookieTheme() {
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${STORAGE_KEY}=`));
  const value = match?.split("=")[1];
  return value === "light" || value === "dark" ? value : null;
}

function readStoredTheme(fallback: AppTheme) {
  const cookieTheme = readCookieTheme();
  if (cookieTheme) return cookieTheme;

  const storedTheme = window.localStorage.getItem(STORAGE_KEY);
  if (storedTheme === "light" || storedTheme === "dark") return storedTheme;

  return fallback;
}

function sharedCookieDomain() {
  const hostname = window.location.hostname;
  return hostname === "amotcx.com" || hostname.endsWith(".amotcx.com")
    ? " Domain=.amotcx.com;"
    : "";
}

function persistTheme(theme: AppTheme) {
  window.localStorage.setItem(STORAGE_KEY, theme);
  const secure = window.location.protocol === "https:" ? " Secure;" : "";
  document.cookie = `${STORAGE_KEY}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax;${sharedCookieDomain()}${secure}`;
}

export function ThemeProvider({
  children,
  initialTheme = DEFAULT_THEME,
}: {
  children: ReactNode;
  initialTheme?: AppTheme;
}) {
  const [resolvedTheme, setResolvedTheme] = useState<AppTheme>(initialTheme);

  useEffect(() => {
    const theme = readStoredTheme(initialTheme);
    setResolvedTheme(theme);
    applyTheme(theme);
    persistTheme(theme);
  }, [initialTheme]);

  const setTheme = useCallback((theme: AppTheme) => {
    persistTheme(theme);
    setResolvedTheme(theme);
    applyTheme(theme);
  }, []);

  const value = useMemo(
    () => ({
      resolvedTheme,
      setTheme,
    }),
    [resolvedTheme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useAppTheme must be used inside ThemeProvider");
  }
  return context;
}
