"use client";

import { useCallback, useEffect, useState } from "react";

import HabitTracker from "@/components/HabitTracker";
import LoginScreen from "@/components/LoginScreen";
import { todayKey } from "@/lib/dates";
import { verifyLicense } from "@/lib/license";
import {
  clearLicense,
  enableOfflineShell,
  installLicenseFetch,
  loadLicense,
  readStateCache,
  saveLicense,
  type StoredLicense,
} from "@/lib/license-client";
import { installLocalApi } from "@/lib/local-api";
import { IS_APK } from "@/lib/native";
import { PLANS, type Account } from "@/lib/plans";
import type { AppState } from "@/lib/types";

type Phase =
  | { kind: "checking" }
  | { kind: "login"; message?: string }
  | { kind: "app"; account: Account; state: AppState; offline: boolean };

function accountOf(license: StoredLicense): Account {
  return {
    username: license.id,
    plan: license.plan,
    planLabel: PLANS[license.plan].label,
    isAdmin: license.isAdmin,
    activatedAt: license.activatedAt,
    expiresAt: license.expiresAt,
  };
}

/**
 * Whole-app gate. The ID-pass is verified on the device (works offline);
 * when online it is also synced with the server for expiry / revocation.
 */
export default function AppGate() {
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });

  const open = useCallback(async (license: StoredLicense) => {
    // APK: every /api call is answered on the device (fully offline).
    if (IS_APK) installLocalApi(license);
    else installLicenseFetch(license.id, license.password);
    let current = license;
    let offline = false;

    // Online sync: the server is the source of truth for activation/expiry/revocation.
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.status === 401) {
        const body = (await res.json().catch(() => ({}))) as { reason?: string };
        if (body.reason === "expired" || body.reason === "revoked") {
          clearLicense();
          setPhase({
            kind: "login",
            message: body.reason === "expired" ? `Your ${PLANS[license.plan].label} has expired.` : "This ID-pass was revoked.",
          });
          return;
        }
      } else if (res.ok) {
        const data = (await res.json()) as { account: Account };
        current = { ...license, activatedAt: data.account.activatedAt, expiresAt: data.account.expiresAt };
        saveLicense(current);
      }
    } catch {
      offline = true;
    }

    // Offline-safe expiry check.
    if (current.expiresAt && Date.now() >= new Date(current.expiresAt).getTime()) {
      clearLicense();
      setPhase({ kind: "login", message: `Your ${PLANS[current.plan].label} has expired.` });
      return;
    }

    const day = todayKey();
    let state: AppState | null = null;
    if (!offline) {
      try {
        const res = await fetch(`/api/state?day=${day}`, { cache: "no-store" });
        if (res.ok) state = (await res.json()) as AppState;
        else offline = true;
      } catch {
        offline = true;
      }
    }
    if (!state) state = readStateCache(current.id) ?? { habits: [], today: day, penalties: [] };
    setPhase({ kind: "app", account: accountOf(current), state: { ...state, penalties: state.penalties ?? [] }, offline });
  }, []);

  useEffect(() => {
    void enableOfflineShell();
    const stored = loadLicense();
    if (stored && verifyLicense(stored.id, stored.password)) {
      void open(stored);
    } else {
      clearLicense();
      setPhase({ kind: "login" });
    }
  }, [open]);

  if (phase.kind === "checking") {
    return (
      <div className="grid h-full w-full place-items-center bg-black">
        <div className="text-center">
          <img
            src="/icons/icon-192.png"
            alt=""
            width={64}
            height={64}
            className="mx-auto h-16 w-16 animate-pulse rounded-[20px]"
          />
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/40">Unlocking…</p>
        </div>
      </div>
    );
  }

  if (phase.kind === "login") {
    return <LoginScreen message={phase.message} onUnlock={(license) => void open(license)} />;
  }

  return <HabitTracker initialState={phase.state} account={phase.account} startOffline={phase.offline} />;
}
