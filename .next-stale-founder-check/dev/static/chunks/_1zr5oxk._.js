(globalThis["TURBOPACK"] || (globalThis["TURBOPACK"] = [])).push([typeof document === "object" ? document.currentScript : undefined,
"[project]/lib/supabase/env.ts [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

/**
 * Read NEXT_PUBLIC_* vars with static property access so Next.js can inline them.
 * Do not use process.env[variableName] — that breaks client bundles.
 */ __turbopack_context__.s([
    "getSupabasePublicEnv",
    ()=>getSupabasePublicEnv,
    "hasSupabasePublicEnv",
    ()=>hasSupabasePublicEnv
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$build$2f$polyfills$2f$process$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = /*#__PURE__*/ __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.2.7_@babel+core@7.29.7_react-dom@19.2.6_react@19.2.6__react@19.2.6/node_modules/next/dist/build/polyfills/process.js [app-client] (ecmascript)");
function getSupabasePublicEnv() {
    const url = ("TURBOPACK compile-time value", "https://yltscrxeefifsshlncnq.supabase.co");
    const anonKey = ("TURBOPACK compile-time value", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlsdHNjcnhlZWZpZnNzaGxuY25xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4NDkxMDYsImV4cCI6MjA5NDQyNTEwNn0.jb5Gu8jzEXNA-xGGbxaGxCRF0V5Oe8EI23P6NqFG-hU");
    if ("TURBOPACK compile-time falsy", 0) //TURBOPACK unreachable
    ;
    return {
        url,
        anonKey
    };
}
function hasSupabasePublicEnv() {
    return Boolean(("TURBOPACK compile-time value", "https://yltscrxeefifsshlncnq.supabase.co") && ("TURBOPACK compile-time value", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlsdHNjcnhlZWZpZnNzaGxuY25xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4NDkxMDYsImV4cCI6MjA5NDQyNTEwNn0.jb5Gu8jzEXNA-xGGbxaGxCRF0V5Oe8EI23P6NqFG-hU"));
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/lib/supabase/client.ts [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "createClient",
    ()=>createClient
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f40$supabase$2b$ssr$40$0$2e$10$2e$3_$40$supabase$2b$supabase$2d$js$40$2$2e$106$2e$0$2f$node_modules$2f40$supabase$2f$ssr$2f$dist$2f$module$2f$createBrowserClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/@supabase+ssr@0.10.3_@supabase+supabase-js@2.106.0/node_modules/@supabase/ssr/dist/module/createBrowserClient.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/env.ts [app-client] (ecmascript)");
;
;
let browserClient;
function createClient() {
    if (browserClient) return browserClient;
    const { url, anonKey } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getSupabasePublicEnv"])();
    browserClient = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f40$supabase$2b$ssr$40$0$2e$10$2e$3_$40$supabase$2b$supabase$2d$js$40$2$2e$106$2e$0$2f$node_modules$2f40$supabase$2f$ssr$2f$dist$2f$module$2f$createBrowserClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createBrowserClient"])(url, anonKey);
    return browserClient;
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/lib/wallet/deposit-config.ts [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "OFFICIAL_WALLET_DEPOSIT_CONFIG",
    ()=>OFFICIAL_WALLET_DEPOSIT_CONFIG,
    "parseWalletDepositConfig",
    ()=>parseWalletDepositConfig,
    "validateWalletAddress",
    ()=>validateWalletAddress,
    "walletConfigToAddressMap",
    ()=>walletConfigToAddressMap
]);
const NETWORKS = [
    'trc20',
    'bep20',
    'erc20',
    'sol'
];
const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;
const SOLANA_ADDRESS_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const QR_PATHS = {
    trc20: '/wallet/qr-trc20.png',
    bep20: '/wallet/qr-bep20.png',
    erc20: '/wallet/qr-erc20.png',
    sol: '/wallet/qr-sol.png'
};
const OFFICIAL_WALLET_DEPOSIT_CONFIG = {
    trc20: {
        address: 'TMYXpsUBWPZEYQprQeRUbzp3oDdLS1HHqd',
        qr: QR_PATHS.trc20
    },
    bep20: {
        address: '0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0',
        qr: QR_PATHS.bep20
    },
    erc20: {
        address: '0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0',
        qr: QR_PATHS.erc20
    },
    sol: {
        address: '6YxFD7tErBi8Feqw9JJ2sLLu1AYxBAb4nna5U1LyY8iZ',
        qr: QR_PATHS.sol
    }
};
const LEGACY_WALLET_ADDRESSES = {
    trc20: 'TNh3BcwDfRPSvR9QSrApXqkVHWcEgqimCF',
    bep20: '0xb02d8dab9a25e116a87b0b3c579d30be93c61d42',
    erc20: '0xb02d8dab9a25e116a87b0b3c579d30be93c61d42',
    sol: '6YxFD7tErBi8Feqw9JJ2sLLu1AYxBAb4nna5U1LyY8iZ'
};
function readConfigEntry(value, network) {
    if (!value || typeof value !== 'object') {
        throw new Error('Deposit wallet settings are missing.');
    }
    const settings = value;
    const rawEntry = settings[network];
    if (typeof rawEntry === 'string') {
        const address = rawEntry.trim();
        return {
            address: address === LEGACY_WALLET_ADDRESSES[network] ? OFFICIAL_WALLET_DEPOSIT_CONFIG[network].address : address,
            qr: typeof settings[`${network}_qr`] === 'string' ? String(settings[`${network}_qr`]).trim() : QR_PATHS[network]
        };
    }
    if (!rawEntry || typeof rawEntry !== 'object') {
        return OFFICIAL_WALLET_DEPOSIT_CONFIG[network];
    }
    const entry = rawEntry;
    return {
        address: typeof entry.address === 'string' ? entry.address.trim() : '',
        qr: typeof entry.qr === 'string' && entry.qr.trim() ? entry.qr.trim() : QR_PATHS[network]
    };
}
function validateWalletAddress(network, address) {
    if (!address) {
        throw new Error(`${network.toUpperCase()} deposit address is missing.`);
    }
    if (network === 'trc20') {
        if (!address.startsWith('T')) {
            throw new Error('TRC20 deposit address must start with T.');
        }
        return address;
    }
    if (network === 'sol') {
        if (!SOLANA_ADDRESS_PATTERN.test(address)) {
            throw new Error('SOL deposit address must be a valid Solana address.');
        }
        return address;
    }
    if (!EVM_ADDRESS_PATTERN.test(address)) {
        throw new Error(`${network.toUpperCase()} deposit address must be a valid EVM address.`);
    }
    return address;
}
function parseWalletDepositConfig(value) {
    const config = {};
    for (const network of NETWORKS){
        const entry = readConfigEntry(value, network);
        const address = entry.address ? validateWalletAddress(network, entry.address) : '';
        if (address && !entry.qr) {
            throw new Error(`${network.toUpperCase()} deposit QR is missing.`);
        }
        config[network] = {
            address,
            qr: entry.qr
        };
    }
    return config;
}
function walletConfigToAddressMap(config) {
    return {
        trc20: config.trc20.address,
        bep20: config.bep20.address,
        erc20: config.erc20.address,
        sol: config.sol.address
    };
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/lib/db/settings.ts [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "DEFAULT_RATE_SETTINGS",
    ()=>DEFAULT_RATE_SETTINGS,
    "DEFAULT_RATE_SPREAD",
    ()=>DEFAULT_RATE_SPREAD,
    "DEFAULT_USD_INR_RATE",
    ()=>DEFAULT_USD_INR_RATE,
    "fetchExchangeRate",
    ()=>fetchExchangeRate,
    "fetchExchangeRateSettings",
    ()=>fetchExchangeRateSettings,
    "fetchWalletAddresses",
    ()=>fetchWalletAddresses,
    "fetchWalletDepositConfig",
    ()=>fetchWalletDepositConfig,
    "parseRateSettings",
    ()=>parseRateSettings,
    "resolveRateFromSettings",
    ()=>resolveRateFromSettings,
    "saveExchangeRateSettings",
    ()=>saveExchangeRateSettings
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/client.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$wallet$2f$deposit$2d$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/wallet/deposit-config.ts [app-client] (ecmascript)");
;
;
const DEFAULT_USD_INR_RATE = 83.25;
const DEFAULT_RATE_SPREAD = 1;
const RATE_CACHE_KEY = 'airdrop-mania-rate';
const DEFAULT_RATE_SETTINGS = {
    mode: 'default',
    customRate: DEFAULT_USD_INR_RATE + DEFAULT_RATE_SPREAD,
    baseUsdInr: DEFAULT_USD_INR_RATE,
    spread: DEFAULT_RATE_SPREAD
};
function parseRateSettings(value) {
    if (!value || typeof value !== 'object') return DEFAULT_RATE_SETTINGS;
    const settings = value;
    const legacyRate = typeof settings.usdt_inr === 'number' && settings.usdt_inr > 0 ? settings.usdt_inr : DEFAULT_RATE_SETTINGS.customRate;
    const customRate = typeof settings.custom_rate === 'number' && settings.custom_rate > 0 ? settings.custom_rate : typeof settings.customRate === 'number' && settings.customRate > 0 ? settings.customRate : legacyRate;
    const baseUsdInr = typeof settings.base_usd_inr === 'number' && settings.base_usd_inr > 0 ? settings.base_usd_inr : typeof settings.baseUsdInr === 'number' && settings.baseUsdInr > 0 ? settings.baseUsdInr : DEFAULT_RATE_SETTINGS.baseUsdInr;
    const spread = typeof settings.spread === 'number' && settings.spread >= 0 ? settings.spread : DEFAULT_RATE_SETTINGS.spread;
    return {
        mode: settings.mode === 'custom' ? 'custom' : 'default',
        customRate,
        baseUsdInr,
        spread
    };
}
function resolveRateFromSettings(settings) {
    return settings.mode === 'custom' ? settings.customRate : settings.baseUsdInr + settings.spread;
}
function readCachedRateSettings() {
    if ("TURBOPACK compile-time falsy", 0) //TURBOPACK unreachable
    ;
    const cached = window.localStorage.getItem(RATE_CACHE_KEY);
    if (!cached) return null;
    try {
        return parseRateSettings(JSON.parse(cached));
    } catch  {
        return null;
    }
}
function cacheRateSettings(settings) {
    if ("TURBOPACK compile-time falsy", 0) //TURBOPACK unreachable
    ;
    window.localStorage.setItem(RATE_CACHE_KEY, JSON.stringify(settings));
}
async function fetchExchangeRateSettings() {
    if ("TURBOPACK compile-time truthy", 1) {
        try {
            const response = await fetch('/api/rate', {
                cache: 'no-store'
            });
            const data = await response.json().catch(()=>null);
            if (response.ok && data?.settings) {
                const parsed = parseRateSettings(data.settings);
                cacheRateSettings(parsed);
                return parsed;
            }
        } catch  {
        // Fall back to the Supabase client path below for authenticated app pages.
        }
    }
    const supabase = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createClient"])();
    const { data, error } = await supabase.from('platform_settings').select('value').eq('key', 'exchange_rate').maybeSingle();
    if (error || !data?.value) return readCachedRateSettings() ?? DEFAULT_RATE_SETTINGS;
    return parseRateSettings(data.value);
}
async function fetchExchangeRate() {
    return resolveRateFromSettings(await fetchExchangeRateSettings());
}
async function saveExchangeRateSettings(settings) {
    cacheRateSettings(settings);
    const supabase = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createClient"])();
    const value = {
        mode: settings.mode,
        custom_rate: settings.customRate,
        base_usd_inr: settings.baseUsdInr,
        spread: settings.spread,
        usdt_inr: resolveRateFromSettings(settings)
    };
    const updatedAt = new Date().toISOString();
    const { data: updated, error: updateError } = await supabase.from('platform_settings').update({
        value,
        updated_at: updatedAt
    }).eq('key', 'exchange_rate').select('value').maybeSingle();
    if (!updateError && updated?.value) {
        const parsed = parseRateSettings(updated.value);
        cacheRateSettings(parsed);
        return parsed;
    }
    const { data: upserted, error: upsertError } = await supabase.from('platform_settings').upsert({
        key: 'exchange_rate',
        value,
        updated_at: updatedAt
    }, {
        onConflict: 'key'
    }).select('value').single();
    if (!upsertError && upserted?.value) {
        const parsed = parseRateSettings(upserted.value);
        cacheRateSettings(parsed);
        return parsed;
    }
    const response = await fetch('/api/admin/rate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(settings)
    });
    const data = await response.json().catch(()=>null);
    if (response.ok && data?.settings) {
        const parsed = parseRateSettings(data.settings);
        cacheRateSettings(parsed);
        return parsed;
    }
    return parseRateSettings(settings);
}
async function fetchWalletDepositConfig() {
    const supabase = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createClient"])();
    const { data, error } = await supabase.from('platform_settings').select('value').eq('key', 'wallets').maybeSingle();
    if (error) {
        throw new Error('Could not load deposit wallet settings.');
    }
    if (!data?.value) {
        throw new Error('Deposit wallet settings are missing.');
    }
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$wallet$2f$deposit$2d$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["parseWalletDepositConfig"])(data.value);
}
async function fetchWalletAddresses() {
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$wallet$2f$deposit$2d$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["walletConfigToAddressMap"])(await fetchWalletDepositConfig());
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/components/rate-provider.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "RateProvider",
    ()=>RateProvider,
    "useRate",
    ()=>useRate
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.2.7_@babel+core@7.29.7_react-dom@19.2.6_react@19.2.6__react@19.2.6/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.2.7_@babel+core@7.29.7_react-dom@19.2.6_react@19.2.6__react@19.2.6/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/client.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/env.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/db/settings.ts [app-client] (ecmascript)");
;
var _s = __turbopack_context__.k.signature(), _s1 = __turbopack_context__.k.signature();
"use client";
;
;
;
;
const RateContext = /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createContext"])(null);
const CHANNEL_NAME = "airdrop-mania-rate";
const RATE_DISPLAY_RESET_MS = 7000;
const LIVE_RATE_TIMEOUT_MS = 1200;
const LIVE_RATE_URLS = [
    "https://open.er-api.com/v6/latest/USD",
    "https://api.frankfurter.app/latest?from=USD&to=INR"
];
function clampRate(value, fallback = __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_USD_INR_RATE"]) {
    return Number.isFinite(value) && value > 0 ? value : fallback;
}
function readCachedRate() {
    if ("TURBOPACK compile-time falsy", 0) //TURBOPACK unreachable
    ;
    const cached = window.localStorage.getItem(CHANNEL_NAME);
    if (!cached) return null;
    try {
        const parsed = JSON.parse(cached);
        if (parsed.mode !== "default" && parsed.mode !== "custom") return null;
        return {
            ...__TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"],
            ...parsed,
            mode: parsed.mode,
            customRate: clampRate(Number(parsed.customRate), __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"].customRate),
            baseUsdInr: clampRate(Number(parsed.baseUsdInr), __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"].baseUsdInr),
            spread: Number.isFinite(Number(parsed.spread)) && Number(parsed.spread) >= 0 ? Number(parsed.spread) : __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"].spread
        };
    } catch  {
        return null;
    }
}
function cacheRate(settings) {
    if ("TURBOPACK compile-time falsy", 0) //TURBOPACK unreachable
    ;
    window.localStorage.setItem(CHANNEL_NAME, JSON.stringify(settings));
}
async function fetchLiveUsdInr(signal) {
    for (const url of LIVE_RATE_URLS){
        try {
            const response = await fetch(url, {
                cache: "no-store",
                signal
            });
            if (!response.ok) continue;
            const data = await response.json();
            const rate = Number(data.rates?.INR);
            if (Number.isFinite(rate) && rate > 0) return rate;
        } catch  {
            if (signal.aborted) throw new Error("Live rate request cancelled");
        }
    }
    throw new Error("Unable to fetch live USD/INR rate");
}
async function fetchLiveUsdInrWithTimeout(parentSignal) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(()=>controller.abort(), LIVE_RATE_TIMEOUT_MS);
    const abort = ()=>controller.abort();
    parentSignal?.addEventListener("abort", abort, {
        once: true
    });
    try {
        return await fetchLiveUsdInr(controller.signal);
    } finally{
        window.clearTimeout(timeoutId);
        parentSignal?.removeEventListener("abort", abort);
    }
}
function RateProvider({ children }) {
    _s();
    const [settings, setSettings] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])({
        "RateProvider.useState": ()=>{
            return readCachedRate() ?? __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"];
        }
    }["RateProvider.useState"]);
    const [displayRate, setDisplayRate] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])({
        "RateProvider.useState": ()=>(0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["resolveRateFromSettings"])(readCachedRate() ?? __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"])
    }["RateProvider.useState"]);
    const [loading, setLoading] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(true);
    const [saving, setSaving] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(false);
    const settingsRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(settings);
    const broadcastRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(null);
    const bootstrappedRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(false);
    const applySettings = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useCallback"])({
        "RateProvider.useCallback[applySettings]": (next)=>{
            const normalized = {
                ...next,
                customRate: clampRate(next.customRate, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"].customRate),
                baseUsdInr: clampRate(next.baseUsdInr, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"].baseUsdInr),
                spread: Number.isFinite(next.spread) && next.spread >= 0 ? next.spread : 1
            };
            settingsRef.current = normalized;
            setSettings(normalized);
            cacheRate(normalized);
            setDisplayRate((0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["resolveRateFromSettings"])(normalized));
        }
    }["RateProvider.useCallback[applySettings]"], []);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "RateProvider.useEffect": ()=>{
            if (typeof BroadcastChannel === "undefined") return;
            broadcastRef.current = new BroadcastChannel(CHANNEL_NAME);
            broadcastRef.current.onmessage = ({
                "RateProvider.useEffect": (event)=>{
                    const next = event.data;
                    if (!next?.mode) return;
                    applySettings(next);
                }
            })["RateProvider.useEffect"];
            return ({
                "RateProvider.useEffect": ()=>{
                    broadcastRef.current?.close();
                    broadcastRef.current = null;
                }
            })["RateProvider.useEffect"];
        }
    }["RateProvider.useEffect"], [
        applySettings
    ]);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "RateProvider.useEffect": ()=>{
            let cancelled = false;
            let retryId = null;
            async function bootstrapRate() {
                try {
                    const savedSettings = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["hasSupabasePublicEnv"])() ? await (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["fetchExchangeRateSettings"])() : __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"];
                    if (!cancelled) {
                        applySettings(savedSettings);
                        bootstrappedRef.current = true;
                        setLoading(false);
                    }
                    if (savedSettings.mode === "default") {
                        const liveUsdInr = await fetchLiveUsdInrWithTimeout();
                        if (!cancelled) {
                            applySettings({
                                ...savedSettings,
                                baseUsdInr: liveUsdInr
                            });
                        }
                    }
                } catch  {
                    if (!cancelled) {
                        bootstrappedRef.current = true;
                        setLoading(false);
                        retryId = setTimeout(bootstrapRate, 5000);
                    }
                }
            }
            bootstrapRate();
            return ({
                "RateProvider.useEffect": ()=>{
                    cancelled = true;
                    if (retryId) clearTimeout(retryId);
                }
            })["RateProvider.useEffect"];
        }
    }["RateProvider.useEffect"], [
        applySettings
    ]);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "RateProvider.useEffect": ()=>{
            if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["hasSupabasePublicEnv"])()) return;
            const supabase = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createClient"])();
            const channel = supabase.channel("platform-settings-exchange-rate").on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "platform_settings",
                filter: "key=eq.exchange_rate"
            }, {
                "RateProvider.useEffect.channel": (payload)=>{
                    const value = payload.new && "value" in payload.new ? payload.new.value : null;
                    if (!value || typeof value !== "object") return;
                    const raw = value;
                    applySettings({
                        mode: raw.mode === "custom" ? "custom" : "default",
                        customRate: clampRate(Number(raw.custom_rate ?? raw.usdt_inr)),
                        baseUsdInr: clampRate(Number(raw.base_usd_inr)),
                        spread: Number.isFinite(raw.spread) && Number(raw.spread) >= 0 ? Number(raw.spread) : __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"].spread
                    });
                }
            }["RateProvider.useEffect.channel"]).subscribe();
            return ({
                "RateProvider.useEffect": ()=>{
                    supabase.removeChannel(channel);
                }
            })["RateProvider.useEffect"];
        }
    }["RateProvider.useEffect"], [
        applySettings
    ]);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "RateProvider.useEffect": ()=>{
            const controller = new AbortController();
            async function refreshLiveRate() {
                if (!bootstrappedRef.current) return;
                if (settingsRef.current.mode !== "default") return;
                try {
                    const liveUsdInr = await fetchLiveUsdInrWithTimeout(controller.signal);
                    applySettings({
                        ...settingsRef.current,
                        baseUsdInr: liveUsdInr
                    });
                } catch  {
                    applySettings({
                        ...settingsRef.current,
                        baseUsdInr: settingsRef.current.baseUsdInr || __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["DEFAULT_USD_INR_RATE"]
                    });
                }
            }
            refreshLiveRate();
            const id = window.setInterval(refreshLiveRate, 30000);
            return ({
                "RateProvider.useEffect": ()=>{
                    controller.abort();
                    window.clearInterval(id);
                }
            })["RateProvider.useEffect"];
        }
    }["RateProvider.useEffect"], [
        applySettings
    ]);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "RateProvider.useEffect": ()=>{
            const id = window.setInterval({
                "RateProvider.useEffect.id": ()=>{
                    const current = settingsRef.current;
                    const baseRate = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["resolveRateFromSettings"])(current);
                    const fluctuation = current.mode === "default" ? Math.random() * 0.4 - 0.2 : 0;
                    setDisplayRate(Math.max(0, baseRate + fluctuation));
                }
            }["RateProvider.useEffect.id"], RATE_DISPLAY_RESET_MS);
            return ({
                "RateProvider.useEffect": ()=>window.clearInterval(id)
            })["RateProvider.useEffect"];
        }
    }["RateProvider.useEffect"], []);
    const saveRateMode = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useCallback"])({
        "RateProvider.useCallback[saveRateMode]": async ({ mode, customRate })=>{
            const next = {
                ...settingsRef.current,
                mode,
                customRate: clampRate(customRate, settingsRef.current.customRate)
            };
            setSaving(true);
            applySettings(next);
            broadcastRef.current?.postMessage(next);
            try {
                const saved = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["saveExchangeRateSettings"])(next);
                applySettings(saved);
                broadcastRef.current?.postMessage(saved);
            } finally{
                setSaving(false);
            }
        }
    }["RateProvider.useCallback[saveRateMode]"], [
        applySettings
    ]);
    const value = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMemo"])({
        "RateProvider.useMemo[value]": ()=>({
                rate: displayRate,
                baseUsdInr: settings.baseUsdInr,
                mode: settings.mode,
                customRate: settings.customRate,
                spread: settings.spread,
                loading,
                saving,
                saveRateMode
            })
    }["RateProvider.useMemo[value]"], [
        displayRate,
        loading,
        saveRateMode,
        saving,
        settings
    ]);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(RateContext.Provider, {
        value: value,
        children: children
    }, void 0, false, {
        fileName: "[project]/components/rate-provider.tsx",
        lineNumber: 308,
        columnNumber: 10
    }, this);
}
_s(RateProvider, "rzf8iDWcKR81E9gFf74CCPIEb7o=");
_c = RateProvider;
function useRate() {
    _s1();
    const context = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useContext"])(RateContext);
    if (!context) {
        throw new Error("useRate must be used inside RateProvider");
    }
    return context;
}
_s1(useRate, "b9L3QQ+jgeyIrH0NfHrJ8nn7VMU=");
var _c;
__turbopack_context__.k.register(_c, "RateProvider");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/components/theme-provider.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "ThemeProvider",
    ()=>ThemeProvider,
    "useAppTheme",
    ()=>useAppTheme
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.2.7_@babel+core@7.29.7_react-dom@19.2.6_react@19.2.6__react@19.2.6/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.2.7_@babel+core@7.29.7_react-dom@19.2.6_react@19.2.6__react@19.2.6/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
;
var _s = __turbopack_context__.k.signature(), _s1 = __turbopack_context__.k.signature();
"use client";
;
const STORAGE_KEY = "amotcx-theme";
const DEFAULT_THEME = "dark";
const ThemeContext = /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createContext"])(null);
function applyTheme(theme) {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
}
function readCookieTheme() {
    const match = document.cookie.split("; ").find((row)=>row.startsWith(`${STORAGE_KEY}=`));
    const value = match?.split("=")[1];
    return value === "light" || value === "dark" ? value : null;
}
function readStoredTheme(fallback) {
    const cookieTheme = readCookieTheme();
    if (cookieTheme) return cookieTheme;
    const storedTheme = window.localStorage.getItem(STORAGE_KEY);
    if (storedTheme === "light" || storedTheme === "dark") return storedTheme;
    return fallback;
}
function sharedCookieDomain() {
    const hostname = window.location.hostname;
    return hostname === "amotcx.com" || hostname.endsWith(".amotcx.com") ? " Domain=.amotcx.com;" : "";
}
function persistTheme(theme) {
    window.localStorage.setItem(STORAGE_KEY, theme);
    const secure = window.location.protocol === "https:" ? " Secure;" : "";
    document.cookie = `${STORAGE_KEY}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax;${sharedCookieDomain()}${secure}`;
}
function ThemeProvider({ children, initialTheme = DEFAULT_THEME }) {
    _s();
    const [resolvedTheme, setResolvedTheme] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(initialTheme);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "ThemeProvider.useEffect": ()=>{
            const theme = readStoredTheme(initialTheme);
            setResolvedTheme(theme);
            applyTheme(theme);
            persistTheme(theme);
        }
    }["ThemeProvider.useEffect"], [
        initialTheme
    ]);
    const setTheme = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useCallback"])({
        "ThemeProvider.useCallback[setTheme]": (theme)=>{
            persistTheme(theme);
            setResolvedTheme(theme);
            applyTheme(theme);
        }
    }["ThemeProvider.useCallback[setTheme]"], []);
    const value = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMemo"])({
        "ThemeProvider.useMemo[value]": ()=>({
                resolvedTheme,
                setTheme
            })
    }["ThemeProvider.useMemo[value]"], [
        resolvedTheme,
        setTheme
    ]);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(ThemeContext.Provider, {
        value: value,
        children: children
    }, void 0, false, {
        fileName: "[project]/components/theme-provider.tsx",
        lineNumber: 91,
        columnNumber: 10
    }, this);
}
_s(ThemeProvider, "rAH4LcP4rBIRXcIp52HVWHh0i7A=");
_c = ThemeProvider;
function useAppTheme() {
    _s1();
    const context = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useContext"])(ThemeContext);
    if (!context) {
        throw new Error("useAppTheme must be used inside ThemeProvider");
    }
    return context;
}
_s1(useAppTheme, "b9L3QQ+jgeyIrH0NfHrJ8nn7VMU=");
var _c;
__turbopack_context__.k.register(_c, "ThemeProvider");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/lib/referrals/config.ts [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "REFERRAL_BASE_URL",
    ()=>REFERRAL_BASE_URL,
    "REFERRAL_COOKIE_NAME",
    ()=>REFERRAL_COOKIE_NAME,
    "REFERRAL_MINIMUM_CLAIM_USD",
    ()=>REFERRAL_MINIMUM_CLAIM_USD,
    "REFERRAL_MINIMUM_CLAIM_USD_LABEL",
    ()=>REFERRAL_MINIMUM_CLAIM_USD_LABEL,
    "REFERRAL_RATE_PER_TRANSACTION",
    ()=>REFERRAL_RATE_PER_TRANSACTION,
    "REFERRAL_STORAGE_KEY",
    ()=>REFERRAL_STORAGE_KEY,
    "clearReferralCookie",
    ()=>clearReferralCookie,
    "normalizeReferralCode",
    ()=>normalizeReferralCode,
    "readReferralCookie",
    ()=>readReferralCookie,
    "writeReferralCookie",
    ()=>writeReferralCookie
]);
const REFERRAL_RATE_PER_TRANSACTION = 0.003;
const REFERRAL_MINIMUM_CLAIM_USD = 22;
const REFERRAL_MINIMUM_CLAIM_USD_LABEL = '$22';
const REFERRAL_BASE_URL = 'https://amotcx.com';
const REFERRAL_STORAGE_KEY = 'amotcx-referral-code';
const REFERRAL_COOKIE_NAME = 'amotcx_referral_code';
function normalizeReferralCode(value) {
    const code = value?.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') ?? '';
    return code.length >= 5 && code.length <= 16 ? code : '';
}
function readReferralCookie() {
    if (typeof document === 'undefined') return '';
    const match = document.cookie.split('; ').find((cookie)=>cookie.startsWith(`${REFERRAL_COOKIE_NAME}=`));
    return normalizeReferralCode(match ? decodeURIComponent(match.split('=').slice(1).join('=')) : '');
}
function writeReferralCookie(code) {
    if (typeof document === 'undefined') return;
    const normalized = normalizeReferralCode(code);
    if (!normalized) return;
    const maxAge = 60 * 60 * 24 * 30;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    const host = window.location.hostname;
    const domain = host === 'amotcx.com' || host === 'www.amotcx.com' || host === 'app.amotcx.com' ? '; Domain=.amotcx.com' : '';
    document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(normalized)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}${domain}`;
}
function clearReferralCookie() {
    if (typeof document === 'undefined') return;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    const host = window.location.hostname;
    const domain = host === 'amotcx.com' || host === 'www.amotcx.com' || host === 'app.amotcx.com' ? '; Domain=.amotcx.com' : '';
    document.cookie = `${REFERRAL_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secure}${domain}`;
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/components/referral-capture.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "ReferralCapture",
    ()=>ReferralCapture
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.2.7_@babel+core@7.29.7_react-dom@19.2.6_react@19.2.6__react@19.2.6/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$referrals$2f$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/referrals/config.ts [app-client] (ecmascript)");
var _s = __turbopack_context__.k.signature();
"use client";
;
;
function ReferralCapture() {
    _s();
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "ReferralCapture.useEffect": ()=>{
            const params = new URLSearchParams(window.location.search);
            const code = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$referrals$2f$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["normalizeReferralCode"])(params.get("ref")) || (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$referrals$2f$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["readReferralCookie"])() || (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$referrals$2f$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["normalizeReferralCode"])(window.localStorage.getItem(__TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$referrals$2f$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["REFERRAL_STORAGE_KEY"]));
            if (!code) return;
            window.localStorage.setItem(__TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$referrals$2f$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["REFERRAL_STORAGE_KEY"], code);
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$referrals$2f$config$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["writeReferralCookie"])(code);
        }
    }["ReferralCapture.useEffect"], []);
    return null;
}
_s(ReferralCapture, "OD7bBpZva5O2jO+Puf00hKivP7c=");
_c = ReferralCapture;
var _c;
__turbopack_context__.k.register(_c, "ReferralCapture");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
]);

//# sourceMappingURL=_1zr5oxk._.js.map