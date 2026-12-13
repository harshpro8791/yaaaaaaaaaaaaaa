"use client";

import { LICENSE_HEADER, licenseHeaderValue, type LicensePlan } from "@/lib/license";
import type { AppState } from "@/lib/types";

// Device-side storage for the unlocked ID-pass + helpers that make the app
// work without cookies (header on every API call) and offline (cached shell + data).

const LICENSE_KEY = "habits-license-v1";
const STATE_KEY = "habits-state-cache-v1";

export type StoredLicense = {
  id: string;
  password: string;
  plan: LicensePlan;
  isAdmin: boolean;
  activatedAt: string | null;
  expiresAt: string | null;
};

export function loadLicense(): StoredLicense | null {
  try {
    const raw = localStorage.getItem(LICENSE_KEY);
    return raw ? (JSON.parse(raw) as StoredLicense) : null;
  } catch {
    return null;
  }
}

export function saveLicense(license: StoredLicense) {
  try {
    localStorage.setItem(LICENSE_KEY, JSON.stringify(license));
  } catch {
    /* storage full / blocked */
  }
}

let headerValue = "";
let installed = false;

export function clearLicense() {
  headerValue = "";
  try {
    localStorage.removeItem(LICENSE_KEY);
  } catch {
    /* ignore */
  }
}

/** Attach the ID-pass to every same-origin /api/ request (no cookies needed). */
export function installLicenseFetch(id: string, password: string) {
  headerValue = licenseHeaderValue(id, password);
  if (installed || typeof window === "undefined") return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const isApi = url.startsWith("/api/") || url.startsWith(`${window.location.origin}/api/`);
      if (isApi && headerValue) {
        const merged = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
        merged.set(LICENSE_HEADER, headerValue);
        return original(input, { ...init, headers: merged });
      }
    } catch {
      /* fall through */
    }
    return original(input, init);
  };
}

// ── Offline data cache ────────────────────────────────────────────────

export function writeStateCache(id: string, state: AppState) {
  try {
    localStorage.setItem(`${STATE_KEY}:${id}`, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

export function readStateCache(id: string): AppState | null {
  try {
    const raw = localStorage.getItem(`${STATE_KEY}:${id}`);
    return raw ? (JSON.parse(raw) as AppState) : null;
  } catch {
    return null;
  }
}

// ── Offline app shell ─────────────────────────────────────────────────

/** Register the service worker and hand it every asset this page loaded. */
export async function enableOfflineShell() {
  if (process.env.NEXT_PUBLIC_APP_MODE === "apk") return; // assets are already inside the APK
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("/sw.js");
    const ready = await navigator.serviceWorker.ready;
    const urls = performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((name) => {
        try {
          const u = new URL(name);
          return (
            u.origin === window.location.origin &&
            (u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/images/") || u.pathname.startsWith("/icons/"))
          );
        } catch {
          return false;
        }
      });
    ready.active?.postMessage({ type: "precache", urls: ["/", ...urls] });
  } catch {
    /* offline shell is best-effort */
  }
}
