"use client";

import { useEffect, useRef, useState } from "react";

import { LockIcon, UserIcon } from "@/components/icons";
import { THEMES } from "@/lib/themes";
import { HAPTIC, haptic } from "@/lib/haptics";
import {
  disablePush,
  enableSystemNotifications,
  isPushSubscribed,
  pushSupported,
  sendTestNotification,
  systemPermission,
} from "@/lib/notify";
import AdminPasses from "@/components/AdminPasses";
import { clearLicense } from "@/lib/license-client";
import {
  getCutoutInfo,
  getIslandMode,
  IS_APK,
  setIslandMode,
  shareFileNative,
  type CutoutInfo,
  type IslandMode,
} from "@/lib/native";
import { planOf, timeLeft, type Account } from "@/lib/plans";
import type { Prefs } from "@/lib/types";

type Props = {
  prefs: Prefs;
  level: number;
  rank: { code: string; title: string; color: string };
  onToast: (message: string) => void;
  onPrefsUpdated: () => void;
  onPatchPrefs: (patch: Record<string, string | boolean>) => Promise<void>;
  onRestored: () => void;
  account: Account;
};

export default function YouView({ prefs, level, rank, onToast, onPrefsUpdated, onPatchPrefs, onRestored, account }: Props) {
  const plan = planOf(account.plan);
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notifyStatus, setNotifyStatus] = useState<{ system: string; push: boolean }>({ system: "…", push: false });
  const [islandMode, setIslandModeState] = useState<IslandMode>("auto");
  const [cutout, setCutout] = useState<CutoutInfo | null>(null);

  useEffect(() => {
    setIslandModeState(getIslandMode());
    void getCutoutInfo().then(setCutout);
  }, []);

  useEffect(() => {
    setNotifyStatus((s) => ({ ...s, system: systemPermission() }));
    void isPushSubscribed().then((push) => setNotifyStatus((s) => ({ ...s, push })));
  }, []);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Saved on the device instantly (works offline) and synced to the server.
  const patchPrefs = (patch: Record<string, string | boolean>) => onPatchPrefs(patch);

  const exportBackup = async () => {
    try {
      const res = await fetch("/api/backup", { cache: "no-store" });
      if (!res.ok) throw new Error("export failed");
      if (IS_APK) {
        const name = `habits-backup-${new Date().toISOString().slice(0, 10)}.json`;
        const ok = await shareFileNative(name, await res.text());
        onToast(ok ? "Backup ready — choose where to save it 💾" : "Could not export backup.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `habits-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onToast("Backup downloaded 💾");
    } catch {
      onToast("Could not export backup.");
    }
  };

  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text) as Record<string, unknown>;
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("restore failed");
      onRestored();
      onToast("Backup restored ✅");
    } catch {
      onToast("That file is not a valid backup.");
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    haptic(HAPTIC.tap);
    clearLicense(); // the pass lives only on this device
    window.location.reload();
  };

  const toggleNotify = async () => {
    if (prefs.notifyEnabled) {
      await disablePush();
      await patchPrefs({ notifyEnabled: false });
      setNotifyStatus((st) => ({ ...st, push: false }));
      onToast("Notifications off");
      return;
    }
    // In-app banners work in every shell (incl. WebView APKs).
    await patchPrefs({ notifyEnabled: true });
    const result = await enableSystemNotifications();
    setNotifyStatus({ system: result.permission, push: result.push });
    onToast(
      result.push
        ? "Notifications on 🔔 — even when the app is closed"
        : result.permission === "granted"
          ? "Notifications on 🔔 — while the app is open / in background"
          : "In-app notifications on 🔔 (this app shell blocks system ones)",
    );
  };

  const clearData = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      if (!res.ok) throw new Error("reset failed");
      setConfirmClear(false);
      onRestored();
      haptic(HAPTIC.success);
      onToast("All data cleared 🧹");
    } catch {
      onToast("Could not clear data.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast("Copied 📋");
    } catch {
      onToast("Copy not available.");
    }
  };

  return (
    <div className="animate-rise min-h-full app-bg px-5 pb-6 pt-2 app-tx">
      <header className="py-2">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.28em] app-ac-tx">Account</p>
        <h1 className="mt-1 text-[20px] font-semibold tracking-[-0.01em]">You</h1>
      </header>

      {/* Profile */}
      <section className="rounded-[24px] border app-line app-card p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl app-ac app-onac">
            <UserIcon className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-semibold">{account.username}</p>
            <p className="text-[10.5px] app-soft">
              Level {level} · Rank {rank.code} {rank.title}
            </p>
          </div>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: rank.color }} />
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-2xl app-card2 px-3 py-2">
          <span className="text-[16px]">{plan.icon}</span>
          <span className="text-[12px] font-semibold" style={{ color: `color-mix(in srgb, ${plan.color} 70%, var(--tx))` }}>
            {plan.label}
          </span>
          <span className="ml-auto text-[10.5px] font-semibold app-soft">{timeLeft(account.expiresAt)}</span>
        </div>
      </section>

      {/* Appearance */}
      <section className="mt-3 rounded-[24px] border app-line app-card p-4">
        <h2 className="text-[14px] font-semibold">Theme & colour</h2>
        <p className="mt-0.5 text-[10px] app-soft">Every shade re-derives cleanly — no mixed palettes.</p>

        <div className="mt-3 grid grid-cols-2 gap-1 rounded-2xl app-card2 p-1">
          {[
            { id: "dark", label: "⬛ Black" },
            { id: "light", label: "⬜ White" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => void patchPrefs({ mode: m.id })}
              className={`tap rounded-xl py-2 text-[12px] font-semibold ${
                prefs.mode === m.id ? "app-ac app-onac" : "app-soft"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {THEMES.map((t) => {
            const selected = prefs.accent === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  void patchPrefs({ accent: t.id });
                }}
                className={`tap rounded-[18px] border p-2.5 text-left ${
                  selected ? "app-acbd app-acsoft" : "app-line app-card2"
                }`}
              >
                <span className="flex h-8 w-full overflow-hidden rounded-full border app-line">
                  {t.stops.map((stop, i) => (
                    <span key={i} className="h-full flex-1" style={{ background: stop }} />
                  ))}
                </span>
                <span className="mt-2 flex items-center justify-between gap-1">
                  <span className={`truncate text-[12px] font-semibold ${selected ? "app-ac-tx" : ""}`}>
                    {t.name}
                  </span>
                  {selected ? (
                    <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full app-ac text-[9px] app-onac">✓</span>
                  ) : null}
                </span>
                <span className="mt-0.5 block truncate text-[9.5px] app-soft">{t.sub}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Focus Island */}
      <section className="mt-3 rounded-[24px] border app-line app-card p-4">
        <h2 className="text-[14px] font-semibold">Focus Island</h2>
        <p className="mt-0.5 text-[10px] app-soft">
          Dynamic-Island style pill for the timer & sounds. Auto shows it only on punch-hole camera phones.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-1 rounded-2xl app-card2 p-1">
          {([
            { id: "auto", label: "Auto" },
            { id: "always", label: "Always" },
            { id: "off", label: "Off" },
          ] as const).map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                haptic(HAPTIC.tap);
                setIslandMode(o.id);
                setIslandModeState(o.id);
              }}
              className={`tap rounded-xl py-2 text-[12px] font-semibold ${islandMode === o.id ? "app-ac app-onac" : "app-soft"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[9.5px] app-faint">
          This phone:{" "}
          {cutout === null
            ? "checking…"
            : cutout.kind === "punch-hole"
              ? "punch-hole camera ✓ — island shown"
              : cutout.kind === "notch"
                ? "waterdrop / notch camera — island hidden in Auto"
                : cutout.kind === "none"
                  ? "no camera cutout — island hidden in Auto"
                  : "could not detect — use Always to force it"}
        </p>
      </section>

      {/* Backup */}
      <section className="mt-3 rounded-[24px] border app-line app-card p-4">
        <h2 className="text-[14px] font-semibold">Backup data</h2>
        <p className="mt-0.5 text-[10px] app-soft">Habits, logs, notes, metrics & focus history in one file.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void exportBackup()}
            className="tap rounded-2xl app-ac py-2.5 text-[12px] font-semibold app-onac"
          >
            💾 Export
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="tap rounded-2xl border app-line app-card2 py-2.5 text-[12px] font-semibold disabled:opacity-60"
          >
            📥 Restore
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            void importBackup(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </section>

      {/* Notifications & haptics */}
      <section className="mt-3 rounded-[24px] border app-line app-card p-4">
        <h2 className="text-[14px] font-semibold">Notifications & feedback</h2>
        <p className="mt-0.5 text-[10px] app-soft">
          Mentor quotes, pending-habit reminders (8 PM) and penalty alerts — automatically.
        </p>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl app-card2 px-3 py-2.5">
          <div>
            <p className="text-[12px] font-semibold">Quote notifications</p>
            <p className="text-[9.5px] app-faint">In-app + system + background push</p>
          </div>
          <button
            type="button"
            onClick={() => void toggleNotify()}
            aria-pressed={prefs.notifyEnabled}
            className={`tap relative h-6 w-11 shrink-0 rounded-full transition-colors ${
              prefs.notifyEnabled ? "app-ac" : "app-line border"
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                prefs.notifyEnabled ? "left-[22px]" : "left-0.5"
              }`}
            />
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl app-card2 px-3 py-2.5">
          <div>
            <p className="text-[12px] font-semibold">Haptic feedback</p>
            <p className="text-[9.5px] app-faint">Vibrate on taps, check-ins & level-ups</p>
          </div>
          <button
            type="button"
            onClick={() => {
              haptic(HAPTIC.tap);
              void patchPrefs({ hapticsEnabled: !prefs.hapticsEnabled });
            }}
            aria-pressed={prefs.hapticsEnabled}
            className={`tap relative h-6 w-11 shrink-0 rounded-full transition-colors ${
              prefs.hapticsEnabled ? "app-ac" : "app-line border"
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                prefs.hapticsEnabled ? "left-[22px]" : "left-0.5"
              }`}
            />
          </button>
        </div>

        <div className="mt-2 space-y-1.5 rounded-2xl app-card2 px-3 py-2.5 text-[10.5px]">
          {[
            { label: "In-app banners", ok: prefs.notifyEnabled, value: prefs.notifyEnabled ? "On · works in APK" : "Off" },
            {
              label: "System notifications",
              ok: notifyStatus.system === "granted",
              value:
                notifyStatus.system === "granted"
                  ? "Allowed"
                  : notifyStatus.system === "denied"
                    ? "Blocked in settings"
                    : notifyStatus.system === "unsupported"
                      ? "Not available in this app shell"
                      : "Not asked yet",
            },
            {
              label: "When app is closed",
              ok: IS_APK ? notifyStatus.system === "granted" : notifyStatus.push,
              value: IS_APK
                ? notifyStatus.system === "granted"
                  ? "Local notifications on (offline)"
                  : "Turn on to allow"
                : notifyStatus.push
                  ? "Push active"
                  : pushSupported()
                    ? "Turn on to subscribe"
                    : "Needs Chrome / installed app",
            },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2">
              <span className="app-soft">{row.label}</span>
              <span className={`font-semibold ${row.ok ? "app-ac-tx" : "app-faint"}`}>
                {row.ok ? "● " : "○ "}
                {row.value}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={async () => {
            haptic(HAPTIC.success);
            const result = await sendTestNotification();
            onToast(result && result.sent > 0 ? `Test sent to ${result.sent} device${result.sent === 1 ? "" : "s"} 🔔` : "In-app test shown 🔔");
          }}
          className="tap mt-2 w-full rounded-2xl border app-line app-card2 py-2.5 text-[12px] font-semibold"
        >
          🔔 Send a test notification
        </button>
      </section>

      {/* Danger zone */}
      <section className="mt-3 rounded-[24px] border app-line app-card p-4">
        <h2 className="text-[14px] font-semibold">Clear data</h2>
        <p className="mt-0.5 text-[10px] app-soft">
          Remove all pre-filled / demo habits, logs, notes, metrics and focus history.
        </p>
        {confirmClear ? (
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="tap flex-1 rounded-2xl border app-line app-card2 py-2.5 text-[12px] font-semibold"
            >
              Keep
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void clearData()}
              className="tap flex-1 rounded-2xl bg-[#ff5f6d] py-2.5 text-[12px] font-semibold text-white disabled:opacity-60"
            >
              Yes, clear all
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="tap mt-3 w-full rounded-2xl border border-[#ff5f6d]/40 bg-[#ff5f6d]/10 py-2.5 text-[12px] font-semibold text-[#ff5f6d]"
          >
            🗑 Clear all data
          </button>
        )}
      </section>

      {/* Your ID-pass */}
      <section className="mt-3 overflow-hidden rounded-[24px] border app-line app-card" aria-label="Your ID-pass">
        <div className="p-4" style={{ background: `linear-gradient(135deg, ${plan.color}26, transparent 70%)` }}>
          <p className="text-[9px] font-bold uppercase tracking-[0.22em] app-faint">Your ID-pass</p>
          <div className="mt-2 flex items-center gap-3">
            <span
              className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-[28px]"
              style={{ background: `${plan.color}22`, boxShadow: `inset 0 0 0 1.5px ${plan.color}66` }}
            >
              {plan.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[19px] font-semibold leading-tight" style={{ color: `color-mix(in srgb, ${plan.color} 70%, var(--tx))` }}>
                {plan.label}
              </p>
              <p className="mt-0.5 text-[11px] app-soft">{plan.blurb}</p>
            </div>
            {account.isAdmin ? (
              <span className="rounded-full app-acsoft px-2 py-1 text-[9px] font-bold uppercase app-ac-tx">Admin</span>
            ) : null}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[10.5px]">
            <div className="rounded-xl app-card2 px-3 py-2">
              <p className="app-faint">ID</p>
              <p className="mt-0.5 truncate font-semibold">{account.username}</p>
            </div>
            <div className="rounded-xl app-card2 px-3 py-2">
              <p className="app-faint">Status</p>
              <p className="mt-0.5 font-semibold app-ac-tx">{timeLeft(account.expiresAt)}</p>
            </div>
          </div>
          {account.activatedAt ? (
            <p className="mt-2 text-[9.5px] app-faint">
              Activated {new Date(account.activatedAt).toLocaleDateString()}
              {account.expiresAt ? ` · ends ${new Date(account.expiresAt).toLocaleString()}` : " · lifetime access"}
            </p>
          ) : null}
          <p className="mt-1 text-[9.5px] app-ac-tx">✓ All premium features unlocked · verified on this device</p>
          <button
            type="button"
            onClick={logout}
            className="tap mt-3 w-full rounded-2xl border app-line app-card2 py-2.5 text-[12px] font-semibold"
          >
            Log out
          </button>
        </div>
      </section>

      {account.isAdmin ? <AdminPasses onToast={onToast} /> : null}

      <p className="mt-4 pb-2 text-center text-[9.5px] app-faint">
        Your data is private to your ID-pass. Back it up often.
      </p>
    </div>
  );
}
