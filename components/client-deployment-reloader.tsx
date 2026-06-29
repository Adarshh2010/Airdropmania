"use client";

import { useEffect } from "react";

const DEPLOYMENT_VERSION_URL = "/client-deployment.json";
const STORAGE_KEY = "amotcx:last-client-build-id";
const RELOAD_KEY_PREFIX = "amotcx:reloaded-client-build:";
const CHECK_INTERVAL_MS = 60_000;

type DeploymentVersion = {
  buildId?: unknown;
};

function readBuildId(value: unknown) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

export function ClientDeploymentReloader() {
  useEffect(() => {
    const currentBuildId = readBuildId(process.env.NEXT_PUBLIC_CLIENT_BUILD_ID);
    if (!currentBuildId) return;
    const bundledBuildId = currentBuildId;

    let stopped = false;

    async function checkForNewDeployment() {
      try {
        const response = await fetch(`${DEPLOYMENT_VERSION_URL}?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (!response.ok || stopped) return;

        const data = (await response.json()) as DeploymentVersion;
        const latestBuildId = readBuildId(data.buildId);
        if (!latestBuildId || stopped) return;

        const storedBuildId = window.localStorage.getItem(STORAGE_KEY);
        if (!storedBuildId) {
          window.localStorage.setItem(STORAGE_KEY, bundledBuildId);
        }

        if (latestBuildId === bundledBuildId) {
          if (storedBuildId !== latestBuildId) {
            window.localStorage.setItem(STORAGE_KEY, latestBuildId);
          }
          return;
        }

        const reloadKey = `${RELOAD_KEY_PREFIX}${latestBuildId}`;
        if (window.sessionStorage.getItem(reloadKey) === "1") {
          window.localStorage.setItem(STORAGE_KEY, latestBuildId);
          return;
        }

        window.localStorage.setItem(STORAGE_KEY, latestBuildId);
        window.sessionStorage.setItem(reloadKey, "1");
        window.location.reload();
      } catch {
        // Version checks must never affect app behavior if storage or fetch is blocked.
      }
    }

    void checkForNewDeployment();
    const intervalId = window.setInterval(() => void checkForNewDeployment(), CHECK_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void checkForNewDeployment();
    };
    const handlePageShow = () => void checkForNewDeployment();

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      stopped = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  return null;
}
