"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import {
  DEFAULT_RATE_SETTINGS,
  DEFAULT_USD_INR_RATE,
  fetchExchangeRateSettings,
  resolveRateFromSettings,
  saveExchangeRateSettings,
  type ExchangeRateSettings,
  type RateMode,
} from "@/lib/db/settings";

type RateContextValue = {
  rate: number;
  baseUsdInr: number;
  mode: RateMode;
  customRate: number;
  spread: number;
  loading: boolean;
  saving: boolean;
  saveRateMode: (input: { mode: RateMode; customRate: number }) => Promise<void>;
};

const RateContext = createContext<RateContextValue | null>(null);
const CHANNEL_NAME = "airdrop-mania-rate";
const RATE_DISPLAY_RESET_MS = 7000;
const LIVE_RATE_TIMEOUT_MS = 1200;
const LIVE_RATE_URLS = [
  "https://open.er-api.com/v6/latest/USD",
  "https://api.frankfurter.app/latest?from=USD&to=INR",
];

function clampRate(value: number, fallback = DEFAULT_USD_INR_RATE) {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function readCachedRate() {
  if (typeof window === "undefined") return null;
  const cached = window.localStorage.getItem(CHANNEL_NAME);
  if (!cached) return null;
  try {
    const parsed = JSON.parse(cached) as Partial<ExchangeRateSettings>;
    if (parsed.mode !== "default" && parsed.mode !== "custom") return null;
    return {
      ...DEFAULT_RATE_SETTINGS,
      ...parsed,
      mode: parsed.mode,
      customRate: clampRate(
        Number(parsed.customRate),
        DEFAULT_RATE_SETTINGS.customRate,
      ),
      baseUsdInr: clampRate(
        Number(parsed.baseUsdInr),
        DEFAULT_RATE_SETTINGS.baseUsdInr,
      ),
      spread:
        Number.isFinite(Number(parsed.spread)) && Number(parsed.spread) >= 0
          ? Number(parsed.spread)
          : DEFAULT_RATE_SETTINGS.spread,
    } satisfies ExchangeRateSettings;
  } catch {
    return null;
  }
}

function cacheRate(settings: ExchangeRateSettings) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CHANNEL_NAME, JSON.stringify(settings));
}

async function fetchLiveUsdInr(signal: AbortSignal) {
  for (const url of LIVE_RATE_URLS) {
    try {
      const response = await fetch(url, {
        cache: "no-store",
        signal,
      });
      if (!response.ok) continue;
      const data = (await response.json()) as { rates?: { INR?: number } };
      const rate = Number(data.rates?.INR);
      if (Number.isFinite(rate) && rate > 0) return rate;
    } catch {
      if (signal.aborted) throw new Error("Live rate request cancelled");
    }
  }

  throw new Error("Unable to fetch live USD/INR rate");
}

async function fetchLiveUsdInrWithTimeout(parentSignal?: AbortSignal) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), LIVE_RATE_TIMEOUT_MS);

  const abort = () => controller.abort();
  parentSignal?.addEventListener("abort", abort, { once: true });

  try {
    return await fetchLiveUsdInr(controller.signal);
  } finally {
    window.clearTimeout(timeoutId);
    parentSignal?.removeEventListener("abort", abort);
  }
}

export function RateProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<ExchangeRateSettings>(() => {
    return readCachedRate() ?? DEFAULT_RATE_SETTINGS;
  });
  const [displayRate, setDisplayRate] = useState(() =>
    resolveRateFromSettings(readCachedRate() ?? DEFAULT_RATE_SETTINGS),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const settingsRef = useRef(settings);
  const broadcastRef = useRef<BroadcastChannel | null>(null);
  const bootstrappedRef = useRef(false);

  const applySettings = useCallback((next: ExchangeRateSettings) => {
    const normalized = {
      ...next,
      customRate: clampRate(next.customRate, DEFAULT_RATE_SETTINGS.customRate),
      baseUsdInr: clampRate(next.baseUsdInr, DEFAULT_RATE_SETTINGS.baseUsdInr),
      spread: Number.isFinite(next.spread) && next.spread >= 0 ? next.spread : 1,
    };
    settingsRef.current = normalized;
    setSettings(normalized);
    cacheRate(normalized);
    setDisplayRate(resolveRateFromSettings(normalized));
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    broadcastRef.current = new BroadcastChannel(CHANNEL_NAME);
    broadcastRef.current.onmessage = (event) => {
      const next = event.data as ExchangeRateSettings | undefined;
      if (!next?.mode) return;
      applySettings(next);
    };
    return () => {
      broadcastRef.current?.close();
      broadcastRef.current = null;
    };
  }, [applySettings]);

  useEffect(() => {
    let cancelled = false;
    let retryId: ReturnType<typeof setTimeout> | null = null;

    async function bootstrapRate() {
      try {
        const savedSettings = hasSupabasePublicEnv()
          ? await fetchExchangeRateSettings()
          : DEFAULT_RATE_SETTINGS;
        if (!cancelled) {
          applySettings(savedSettings);
          bootstrappedRef.current = true;
          setLoading(false);
        }

        if (savedSettings.mode === "default") {
          const liveUsdInr = await fetchLiveUsdInrWithTimeout();
          if (!cancelled) {
            applySettings({ ...savedSettings, baseUsdInr: liveUsdInr });
          }
        }
      } catch {
        if (!cancelled) {
          bootstrappedRef.current = true;
          setLoading(false);
          retryId = setTimeout(bootstrapRate, 5000);
        }
      }
    }

    bootstrapRate();
    return () => {
      cancelled = true;
      if (retryId) clearTimeout(retryId);
    };
  }, [applySettings]);

  useEffect(() => {
    if (!hasSupabasePublicEnv()) return;

    const supabase = createClient();
    const channel = supabase
      .channel("platform-settings-exchange-rate")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "platform_settings",
          filter: "key=eq.exchange_rate",
        },
        (payload: { new: Record<string, unknown> }) => {
          const value = payload.new && "value" in payload.new
            ? payload.new.value
            : null;
          if (!value || typeof value !== "object") return;
          const raw = value as {
            mode?: RateMode;
            custom_rate?: number;
            base_usd_inr?: number;
            spread?: number;
            usdt_inr?: number;
          };
          applySettings({
            mode: raw.mode === "custom" ? "custom" : "default",
            customRate: clampRate(Number(raw.custom_rate ?? raw.usdt_inr)),
            baseUsdInr: clampRate(Number(raw.base_usd_inr)),
            spread:
              Number.isFinite(raw.spread) && Number(raw.spread) >= 0
                ? Number(raw.spread)
                : DEFAULT_RATE_SETTINGS.spread,
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [applySettings]);

  useEffect(() => {
    const controller = new AbortController();

    async function refreshLiveRate() {
      if (!bootstrappedRef.current) return;
      if (settingsRef.current.mode !== "default") return;
      try {
        const liveUsdInr = await fetchLiveUsdInrWithTimeout(controller.signal);
        applySettings({ ...settingsRef.current, baseUsdInr: liveUsdInr });
      } catch {
        applySettings({
          ...settingsRef.current,
          baseUsdInr: settingsRef.current.baseUsdInr || DEFAULT_USD_INR_RATE,
        });
      }
    }

    refreshLiveRate();
    const id = window.setInterval(refreshLiveRate, 30000);
    return () => {
      controller.abort();
      window.clearInterval(id);
    };
  }, [applySettings]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const current = settingsRef.current;
      const baseRate = resolveRateFromSettings(current);
      const fluctuation =
        current.mode === "default" ? Math.random() * 0.4 - 0.2 : 0;
      setDisplayRate(Math.max(0, baseRate + fluctuation));
    }, RATE_DISPLAY_RESET_MS);
    return () => window.clearInterval(id);
  }, []);

  const saveRateMode = useCallback(
    async ({ mode, customRate }: { mode: RateMode; customRate: number }) => {
      const next: ExchangeRateSettings = {
        ...settingsRef.current,
        mode,
        customRate: clampRate(customRate, settingsRef.current.customRate),
      };
      setSaving(true);
      applySettings(next);
      broadcastRef.current?.postMessage(next);
      try {
        const saved = await saveExchangeRateSettings(next);
        applySettings(saved);
        broadcastRef.current?.postMessage(saved);
      } finally {
        setSaving(false);
      }
    },
    [applySettings],
  );

  const value = useMemo(
    () => ({
      rate: displayRate,
      baseUsdInr: settings.baseUsdInr,
      mode: settings.mode,
      customRate: settings.customRate,
      spread: settings.spread,
      loading,
      saving,
      saveRateMode,
    }),
    [displayRate, loading, saveRateMode, saving, settings],
  );

  return <RateContext.Provider value={value}>{children}</RateContext.Provider>;
}

export function useRate() {
  const context = useContext(RateContext);
  if (!context) {
    throw new Error("useRate must be used inside RateProvider");
  }
  return context;
}
