module.exports = [
"[externals]/next/dist/compiled/next-server/app-route-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-route-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/@opentelemetry/api [external] (next/dist/compiled/@opentelemetry/api, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/@opentelemetry/api", () => require("next/dist/compiled/@opentelemetry/api"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/shared/lib/no-fallback-error.external.js [external] (next/dist/shared/lib/no-fallback-error.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/shared/lib/no-fallback-error.external.js", () => require("next/dist/shared/lib/no-fallback-error.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),
"[project]/lib/supabase/env.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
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
}),
"[project]/lib/supabase/client.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "createClient",
    ()=>createClient
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f40$supabase$2b$ssr$40$0$2e$10$2e$3_$40$supabase$2b$supabase$2d$js$40$2$2e$106$2e$0$2f$node_modules$2f40$supabase$2f$ssr$2f$dist$2f$module$2f$createBrowserClient$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/@supabase+ssr@0.10.3_@supabase+supabase-js@2.106.0/node_modules/@supabase/ssr/dist/module/createBrowserClient.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/env.ts [app-route] (ecmascript)");
;
;
let browserClient;
function createClient() {
    if (browserClient) return browserClient;
    const { url, anonKey } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getSupabasePublicEnv"])();
    browserClient = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f40$supabase$2b$ssr$40$0$2e$10$2e$3_$40$supabase$2b$supabase$2d$js$40$2$2e$106$2e$0$2f$node_modules$2f40$supabase$2f$ssr$2f$dist$2f$module$2f$createBrowserClient$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createBrowserClient"])(url, anonKey);
    return browserClient;
}
}),
"[project]/lib/wallet/deposit-config.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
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
}),
"[project]/lib/db/settings.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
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
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/client.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$wallet$2f$deposit$2d$config$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/wallet/deposit-config.ts [app-route] (ecmascript)");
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
    if ("TURBOPACK compile-time truthy", 1) return null;
    //TURBOPACK unreachable
    ;
    const cached = undefined;
}
function cacheRateSettings(settings) {
    if ("TURBOPACK compile-time truthy", 1) return;
    //TURBOPACK unreachable
    ;
}
async function fetchExchangeRateSettings() {
    if ("TURBOPACK compile-time falsy", 0) //TURBOPACK unreachable
    ;
    const supabase = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createClient"])();
    const { data, error } = await supabase.from('platform_settings').select('value').eq('key', 'exchange_rate').maybeSingle();
    if (error || !data?.value) return readCachedRateSettings() ?? DEFAULT_RATE_SETTINGS;
    return parseRateSettings(data.value);
}
async function fetchExchangeRate() {
    return resolveRateFromSettings(await fetchExchangeRateSettings());
}
async function saveExchangeRateSettings(settings) {
    cacheRateSettings(settings);
    const supabase = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createClient"])();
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
    const supabase = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$client$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createClient"])();
    const { data, error } = await supabase.from('platform_settings').select('value').eq('key', 'wallets').maybeSingle();
    if (error) {
        throw new Error('Could not load deposit wallet settings.');
    }
    if (!data?.value) {
        throw new Error('Deposit wallet settings are missing.');
    }
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$wallet$2f$deposit$2d$config$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseWalletDepositConfig"])(data.value);
}
async function fetchWalletAddresses() {
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$wallet$2f$deposit$2d$config$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["walletConfigToAddressMap"])(await fetchWalletDepositConfig());
}
}),
"[project]/lib/supabase/admin.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "createOptionalServiceClient",
    ()=>createOptionalServiceClient
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f40$supabase$2b$supabase$2d$js$40$2$2e$106$2e$0$2f$node_modules$2f40$supabase$2f$supabase$2d$js$2f$dist$2f$index$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/@supabase+supabase-js@2.106.0/node_modules/@supabase/supabase-js/dist/index.mjs [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/env.ts [app-route] (ecmascript)");
;
;
function createOptionalServiceClient() {
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE;
    if (!serviceRoleKey) return null;
    const { url } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getSupabasePublicEnv"])();
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f40$supabase$2b$supabase$2d$js$40$2$2e$106$2e$0$2f$node_modules$2f40$supabase$2f$supabase$2d$js$2f$dist$2f$index$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["createClient"])(url, serviceRoleKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    });
}
}),
"[project]/lib/supabase/server.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "createClient",
    ()=>createClient
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f40$supabase$2b$ssr$40$0$2e$10$2e$3_$40$supabase$2b$supabase$2d$js$40$2$2e$106$2e$0$2f$node_modules$2f40$supabase$2f$ssr$2f$dist$2f$module$2f$createServerClient$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/@supabase+ssr@0.10.3_@supabase+supabase-js@2.106.0/node_modules/@supabase/ssr/dist/module/createServerClient.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$headers$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.2.7_@babel+core@7.29.7_react-dom@19.2.6_react@19.2.6__react@19.2.6/node_modules/next/headers.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/env.ts [app-route] (ecmascript)");
;
;
;
async function createClient() {
    const cookieStore = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$headers$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["cookies"])();
    const { url, anonKey } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getSupabasePublicEnv"])();
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f40$supabase$2b$ssr$40$0$2e$10$2e$3_$40$supabase$2b$supabase$2d$js$40$2$2e$106$2e$0$2f$node_modules$2f40$supabase$2f$ssr$2f$dist$2f$module$2f$createServerClient$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createServerClient"])(url, anonKey, {
        cookies: {
            getAll () {
                return cookieStore.getAll();
            },
            setAll (cookiesToSet) {
                try {
                    cookiesToSet.forEach(({ name, value, options })=>cookieStore.set(name, value, options));
                } catch  {
                // The "setAll" method was called from a Server Component.
                // This can be ignored if you have middleware refreshing
                // user sessions.
                }
            }
        }
    });
}
}),
"[project]/app/api/rate/route.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "GET",
    ()=>GET
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.2.7_@babel+core@7.29.7_react-dom@19.2.6_react@19.2.6__react@19.2.6/node_modules/next/server.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/db/settings.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$admin$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/admin.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$server$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/supabase/server.ts [app-route] (ecmascript)");
;
;
;
;
async function GET() {
    const supabase = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$server$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createClient"])();
    const db = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$supabase$2f$admin$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createOptionalServiceClient"])() ?? supabase;
    const { data, error } = await db.from('platform_settings').select('value, updated_at').eq('key', 'exchange_rate').maybeSingle();
    if (error) {
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            settings: __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"],
            rate: (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["resolveRateFromSettings"])(__TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["DEFAULT_RATE_SETTINGS"]),
            source: 'fallback'
        }, {
            status: 200
        });
    }
    const settings = (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseRateSettings"])(data?.value);
    return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$2$2e$7_$40$babel$2b$core$40$7$2e$29$2e$7_react$2d$dom$40$19$2e$2$2e$6_react$40$19$2e$2$2e$6_$5f$react$40$19$2e$2$2e$6$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
        settings,
        rate: (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$db$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["resolveRateFromSettings"])(settings),
        updatedAt: data?.updated_at ?? null,
        source: data?.value ? 'platform_settings' : 'fallback'
    }, {
        headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate'
        }
    });
}
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__11oqmvv._.js.map