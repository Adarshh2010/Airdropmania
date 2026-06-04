import { NextResponse } from "next/server";
import { getClientIp, jsonError, rateLimit } from "@/lib/security/api";

type SolanaRpcResult = {
  jsonrpc: string;
  id: string;
  result?: {
    context?: {
      slot: number;
    };
    value?: {
      blockhash: string;
      lastValidBlockHeight: number;
    };
  };
  error?: {
    code: number;
    message: string;
  };
};

const FALLBACK_SOLANA_RPC_URLS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
];

function getSolanaRpcUrls() {
  return [
    process.env.SOLANA_RPC_URL,
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
    ...FALLBACK_SOLANA_RPC_URLS,
  ].filter((url, index, urls): url is string => Boolean(url) && urls.indexOf(url) === index);
}

async function requestBlockhash(url: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "amotcx-solana-blockhash",
        method: "getLatestBlockhash",
        params: [{ commitment: "confirmed" }],
      }),
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Solana RPC failed with ${response.status}`);
    }

    const payload = (await response.json()) as SolanaRpcResult;

    if (payload.error) {
      throw new Error(payload.error.message);
    }

    const value = payload.result?.value;

    if (!value?.blockhash) {
      throw new Error("Solana RPC returned no blockhash");
    }

    return value;
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(request: Request) {
  const ipLimit = rateLimit("solana-blockhash-ip", getClientIp(request), {
    limit: 120,
    windowMs: 60_000,
  });
  if (ipLimit) return ipLimit;

  const rpcUrls = getSolanaRpcUrls();

  for (const rpcUrl of rpcUrls) {
    try {
      const blockhash = await requestBlockhash(rpcUrl);
      return NextResponse.json(blockhash, {
        headers: {
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      console.error("[wallet:solana-blockhash] RPC failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return jsonError("Could not prepare Solana deposit. Please try again.", 503);
}
