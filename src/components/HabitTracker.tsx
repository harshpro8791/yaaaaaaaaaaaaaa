"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import AlarmRinging from "@/components/AlarmRinging";
import BottomNav from "@/components/BottomNav";
import FocusIsland from "@/components/FocusIsland";
import InAppBanner from "@/components/InAppBanner";
import FocusView from "@/components/FocusView";
import HabitSheet from "@/components/HabitSheet";
import HabitsView from "@/components/HabitsView";
import HeatmapView from "@/components/HeatmapView";
import LevelUpOverlay from "@/components/LevelUpOverlay";
import PlayerView from "@/components/PlayerView";
import TodayView from "@/components/TodayView";
import YouView from "@/components/YouView";
import { CheckIcon } from "@/components/icons";
import { todayKey } from "@/lib/dates";
import { isDone, nextCount } from "@/lib/habit-utils";
import { alarmFromPrefs, dueOccurrence } from "@/lib/alarm";
import {
  IS_APK,
  onNativeAlarmTap,
  scheduleNativeAlarm,
  scheduleNativeQuotes,
  scheduleNativeReminder,
  setNativeBarStyle,
} from "@/lib/native";
import { soundEngine } from "@/lib/sounds";
import { normalizeAccent } from "@/lib/themes";
import { HAPTIC, haptic, setHapticsEnabled } from "@/lib/haptics";
import {
  ensureServiceWorker,
  notify,
  showInApp,
  startNotificationLoop,
  stopNotificationLoop,
  systemPermission,
} from "@/lib/notify";
import { writeStateCache } from "@/lib/license-client";
import type { Account } from "@/lib/plans";
import type { AppState, FocusSession, Habit, HabitDraft, Penalty, Prefs, Tab } from "@/lib/types";
import { computeXp, XP_CHECKIN, XP_PARTIAL } from "@/lib/xp";

type Props = {
  initialState: AppState;
  account: Account;
  /** Opened without internet → data comes from the on-device cache. */
  startOffline?: boolean;
};

// Settings live on the device first (instant + offline) and sync to the server.
const PREFS_CACHE = "habits-prefs-v1";
const PREFS_PENDING = "habits-prefs-pending-v1";

function defaultPrefs(username: string): Prefs {
  let tz = "UTC";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    /* ignore */
  }
  return {
    mode: "dark",
    accent: "blue",
    username,
    lockEnabled: false,
    lockUser: null,
    lockPlan: null,
    lockExpires: null,
    notifyEnabled: false,
    hapticsEnabled: true,
    tz,
    alarmEnabled: false,
    alarmTime: "06:30",
    alarmRepeat: "daily",
    alarmMission: "mix",
    alarmLevel: "hard",
    alarmLastFired: null,
  };
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked */
  }
}

type LevelUpInfo = {
  level: number;
  rank: string;
  rankCode: string;
  totalXp: number;
};

export default function HabitTracker({ initialState, account, startOffline = false }: Props) {
  const [state, setState] = useState<AppState>(initialState);
  const [day, setDay] = useState(initialState.today);
  const [tab, setTab] = useState<Tab>("today");
  const [sheet, setSheet] = useState<{ habit: Habit | null } | null>(null);
  const [pending, setPending] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUpInfo | null>(null);
  const prefsKey = `${PREFS_CACHE}:${account.username}`;
  const pendingKey = `${PREFS_PENDING}:${account.username}`;
  // Never null → the You tab and the alarm always show, even offline.
  const [prefs, setPrefs] = useState<Prefs | null>(() => ({
    ...defaultPrefs(account.username),
    ...(readJson<Partial<Prefs>>(`${PREFS_CACHE}:${account.username}`) ?? {}),
  }));

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inFlight = useRef<Set<number>>(new Set());

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const fetchSessions = useCallback(() => {
    fetch("/api/focus", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { sessions?: FocusSession[] } | null) => {
        if (data?.sessions) setSessions(data.sessions);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const fetchPrefs = useCallback(() => {
    const pending = readJson<Record<string, string | boolean>>(pendingKey);
    const hasPending = Boolean(pending && Object.keys(pending).length > 0);
    const request = hasPending
      ? fetch("/api/prefs", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pending),
        })
      : fetch("/api/prefs", { cache: "no-store" });
    request
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { prefs?: Prefs } | null) => {
        if (!data?.prefs) return;
        if (hasPending) localStorage.removeItem(pendingKey);
        setPrefs(data.prefs);
      })
      .catch(() => undefined); // offline → keep the on-device settings
  }, [pendingKey]);

  useEffect(() => {
    fetchPrefs();
    const onOnline = () => fetchPrefs();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [fetchPrefs]);

  useEffect(() => {
    if (prefs) writeJson(prefsKey, prefs);
  }, [prefs, prefsKey]);

  // Apply theme mode + accent as CSS variables on the document root.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.mode = prefs?.mode === "light" ? "light" : "dark";
    root.dataset.accent = normalizeAccent(prefs?.accent);
    void setNativeBarStyle(prefs?.mode === "light" ? "light" : "dark");
    setHapticsEnabled(prefs?.hapticsEnabled ?? true);
    if (prefs?.notifyEnabled) {
      if (systemPermission() === "granted") void ensureServiceWorker();
      startNotificationLoop();
    } else {
      stopNotificationLoop();
    }
  }, [prefs]);

  useEffect(() => () => stopNotificationLoop(), []);

  const refresh = useCallback(async (forDay: string) => {
    setSyncing(true);
    try {
      const res = await fetch(`/api/state?day=${forDay}`, { cache: "no-store" });
      if (res.status === 401) {
        window.location.reload(); // pass expired / revoked → login screen
        return;
      }
      if (!res.ok) throw new Error("Could not refresh");
      const data = (await res.json()) as AppState;
      setState(data);
    } finally {
      setSyncing(false);
    }
  }, []);

  // Align the app with the phone's local date once hydrated.
  useEffect(() => {
    const deviceToday = todayKey();
    if (deviceToday !== state.today) {
      setDay(deviceToday);
      void refresh(deviceToday).catch(() => {
        showToast("Couldn't sync. Showing last loaded data.");
      });
    }
  }, [refresh, showToast, state.today]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    if (tab === "stats") fetchSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const xp = useMemo(
    () => computeXp(state.habits, sessions, state.today, state.penalties ?? []),
    [state.habits, sessions, state.today],
  );

  const buzz = (pattern: number | number[] = 10) => haptic(pattern);

  const toggleHabit = useCallback(
    async (habit: Habit, targetDay?: string) => {
      if (inFlight.current.has(habit.id)) return;
      inFlight.current.add(habit.id);
      const target = targetDay ?? day;
      const optimistic = nextCount(habit, target);
      haptic(HAPTIC.toggle);

      const beforeLevel = computeXp(state.habits, sessions, state.today, state.penalties ?? []).level;
      const optimisticHabits = state.habits.map((item) => {
        if (item.id !== habit.id) return item;
        const logs = { ...item.logs };
        if (optimistic === 0) delete logs[target];
        else logs[target] = optimistic;
        return { ...item, logs };
      });
      const after = computeXp(optimisticHabits, sessions, state.today, state.penalties ?? []);
      if (after.level > beforeLevel) {
        setLevelUp({
          level: after.level,
          rank: after.rank.title,
          rankCode: after.rank.code,
          totalXp: after.total,
        });
        haptic(HAPTIC.levelUp);
        soundEngine.chime("break");
      }

      setPending((list) => [...list, habit.id]);
      setState((prev) => ({
        ...prev,
        habits: prev.habits.map((item) => {
          if (item.id !== habit.id) return item;
          const logs = { ...item.logs };
          if (optimistic === 0) delete logs[target];
          else logs[target] = optimistic;
          return { ...item, logs };
        }),
      }));

      try {
        const res = await fetch(`/api/habits/${habit.id}/log`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ day: target }),
        });
        if (!res.ok) throw new Error("check-in failed");
        const data = (await res.json()) as { count: number; goal: number };

        setState((prev) => ({
          ...prev,
          habits: prev.habits.map((item) => {
            if (item.id !== habit.id) return item;
            const logs = { ...item.logs };
            if (data.count <= 0) delete logs[target];
            else logs[target] = data.count;
            return { ...item, logs };
          }),
        }));

        if (data.count > 0) {
          const gain = data.count >= data.goal ? XP_CHECKIN : XP_PARTIAL;
          showToast(
            data.count >= data.goal
              ? `${habit.name} — done! +${gain} XP`
              : `${habit.name} — ${data.count}/${data.goal} · +${gain} XP`,
          );
        }
      } catch {
        showToast("Couldn't save that check-in.");
        void refresh(target).catch(() => undefined);
      } finally {
        inFlight.current.delete(habit.id);
        setPending((list) => list.filter((id) => id !== habit.id));
      }
    },
    [day, refresh, sessions, showToast, state.habits, state.today],
  );

  const saveHabit = useCallback(
    async (draft: HabitDraft) => {
      const editing = sheet?.habit ?? null;
      setSaving(true);
      try {
        const res = await fetch(editing ? `/api/habits/${editing.id}` : "/api/habits", {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        });
        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error ?? "Could not save that habit.");
        }
        await refresh(day);
        setSheet(null);
        showToast(editing ? "Habit updated" : "Habit added 🌱");
        if (!editing) setTab("today");
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Could not save that habit.");
      } finally {
        setSaving(false);
      }
    },
    [day, refresh, sheet, showToast],
  );

  const quickAddHabit = useCallback(
    async (draft: HabitDraft) => {
      setSaving(true);
      try {
        const res = await fetch("/api/habits", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        });
        if (!res.ok) throw new Error("Could not add habit.");
        await refresh(day);
        showToast(`${draft.emoji} ${draft.name} added`);
      } catch {
        showToast("Could not add that habit.");
      } finally {
        setSaving(false);
      }
    },
    [day, refresh, showToast],
  );

  const removeHabit = useCallback(
    async (habit: Habit) => {
      setSaving(true);
      try {
        const res = await fetch(`/api/habits/${habit.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Could not delete habit.");
        await refresh(day);
        showToast("Habit deleted");
      } catch {
        showToast("Could not delete that habit.");
      } finally {
        setSaving(false);
      }
    },
    [day, refresh, showToast],
  );

  const dark = prefs ? prefs.mode !== "light" : true;

  const handleRestored = useCallback(() => {
    void refresh(day);
    fetchSessions();
    fetchPrefs();
  }, [day, refresh, fetchSessions, fetchPrefs]);

  // ── Preferences patch helper (optimistic) ─────────────────────────
  const patchPrefs = useCallback(
    async (patch: Record<string, string | boolean>) => {
      setPrefs((current) => (current ? ({ ...current, ...patch } as Prefs) : current));
      try {
        const res = await fetch("/api/prefs", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error("save failed");
        const data = (await res.json()) as { prefs?: Prefs };
        if (data.prefs) setPrefs(data.prefs);
        const pending = readJson<Record<string, string | boolean>>(pendingKey);
        if (pending) {
          for (const key of Object.keys(patch)) delete pending[key];
          if (Object.keys(pending).length) writeJson(pendingKey, pending);
          else localStorage.removeItem(pendingKey);
        }
      } catch {
        // Offline: keep the change on the device and sync it when back online.
        writeJson(pendingKey, { ...(readJson<Record<string, string | boolean>>(pendingKey) ?? {}), ...patch });
      }
    },
    [pendingKey],
  );

  // Tell the server our time zone so scheduled pushes fire at local times.
  const prefsTz = prefs?.tz;
  useEffect(() => {
    if (!prefsTz) return;
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && tz !== prefsTz) void patchPrefs({ tz });
    } catch {
      /* ignore */
    }
  }, [prefsTz, patchPrefs]);

  // ── Penalty quests ────────────────────────────────────────────────
  const togglePenalty = useCallback(
    async (penalty: Penalty) => {
      const done = !penalty.done;
      haptic(done ? HAPTIC.success : HAPTIC.tap);
      const apply = (value: boolean) =>
        setState((prev) => ({
          ...prev,
          penalties: (prev.penalties ?? []).map((p) => (p.id === penalty.id ? { ...p, done: value } : p)),
        }));
      apply(done);
      if (done) showToast("Penalty cleared · +5 XP 🗡");
      try {
        const res = await fetch(`/api/penalties/${penalty.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ done }),
        });
        if (!res.ok) throw new Error("penalty failed");
      } catch {
        apply(!done);
        showToast("Couldn't save that penalty.");
      }
    },
    [showToast],
  );

  // ── Daily reminders: penalties in the morning, pending habits at night ─
  const stateRef = useRef(state);
  stateRef.current = state;
  const prefsReady = Boolean(prefs);
  useEffect(() => {
    if (!prefsReady) return;
    const today = state.today;
    const open = (state.penalties ?? []).filter((p) => p.day === today && !p.done);
    const penaltyKey = `habits-notice-penalty-${today}`;
    let penaltyTimer: ReturnType<typeof setTimeout> | null = null;
    if (open.length > 0 && localStorage.getItem(penaltyKey) !== "1") {
      localStorage.setItem(penaltyKey, "1");
      penaltyTimer = setTimeout(
        () =>
          notify(
            {
              title: `⚠ ${open.length} penalty quest${open.length === 1 ? "" : "s"} assigned`,
              body: `${open[0].task} — for missing “${open[0].habitName}” yesterday.${open.length > 1 ? ` +${open.length - 1} more.` : ""}`,
              tone: "warn",
            },
            "penalty",
          ),
        1800,
      );
    }
    const checkEvening = () => {
      const dayNow = todayKey();
      const key = `habits-notice-missed-${dayNow}`;
      if (new Date().getHours() < 20 || localStorage.getItem(key) === "1") return;
      const pending = stateRef.current.habits.filter((h) => !isDone(h, dayNow));
      if (pending.length === 0) return;
      localStorage.setItem(key, "1");
      const names = pending.slice(0, 2).map((h) => h.name).join(", ") + (pending.length > 2 ? ` +${pending.length - 2} more` : "");
      notify(
        {
          title: `🔥 ${pending.length} habit${pending.length === 1 ? "" : "s"} still pending`,
          body: `${names} — finish before midnight or face a penalty quest tomorrow.`,
          tone: "warn",
        },
        "missed",
      );
    };
    checkEvening();
    const evening = setInterval(checkEvening, 5 * 60_000);
    return () => {
      if (penaltyTimer) clearTimeout(penaltyTimer);
      clearInterval(evening);
    };
  }, [prefsReady, state.today, state.penalties]);

  // ── Wake-up alarm ─────────────────────────────────────────────────
  const alarm = useMemo(() => (prefs ? alarmFromPrefs(prefs) : null), [prefs]);
  const [ringing, setRinging] = useState<{ key: string; test: boolean; canSnooze: boolean } | null>(null);
  const ringingRef = useRef(ringing);
  ringingRef.current = ringing;
  const snoozeRef = useRef<{ key: string; until: number } | null>(null);
  const snoozedKeys = useRef(new Set<string>());

  useEffect(() => {
    if (!alarm) return;
    const check = (grace = 15) => {
      if (ringingRef.current) return;
      const snoozed = snoozeRef.current;
      if (snoozed) {
        if (Date.now() >= snoozed.until) {
          snoozeRef.current = null;
          setRinging({ key: snoozed.key, test: false, canSnooze: false });
        }
        return;
      }
      const key = dueOccurrence(alarm, new Date(), grace);
      if (key) setRinging({ key, test: false, canSnooze: !snoozedKeys.current.has(key) });
    };
    const params = new URLSearchParams(window.location.search);
    if (params.get("alarm") === "1") {
      // Opened from the alarm push → allow a longer grace window.
      window.history.replaceState(null, "", window.location.pathname);
      check(45);
    } else {
      check();
    }
    const timer = setInterval(() => check(), 10_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [alarm]);

  const finishAlarm = useCallback(() => {
    const current = ringingRef.current;
    setRinging(null);
    if (!current || current.test) return;
    snoozeRef.current = null;
    const patch: Record<string, string | boolean> = { alarmLastFired: current.key };
    if (alarm?.repeat === "once") patch.alarmEnabled = false;
    void patchPrefs(patch);
    showInApp({ title: "☀️ Alarm dismissed", body: "Mission complete. Now go win the day.", tone: "info" });
  }, [alarm, patchPrefs]);

  // Android app: native notifications for quotes, the 8 PM reminder and the alarm.
  const notifyOn = Boolean(prefs?.notifyEnabled);
  const pendingNames = useMemo(
    () => state.habits.filter((h) => !isDone(h, todayKey())).map((h) => h.name),
    [state.habits],
  );
  useEffect(() => {
    if (IS_APK) void scheduleNativeQuotes(notifyOn);
  }, [notifyOn]);
  useEffect(() => {
    if (!IS_APK) return;
    const timer = setTimeout(() => void scheduleNativeReminder(pendingNames, notifyOn), 1500);
    return () => clearTimeout(timer);
  }, [pendingNames, notifyOn]);
  useEffect(() => {
    if (IS_APK) void scheduleNativeAlarm(alarm);
  }, [alarm]);
  const alarmRef = useRef(alarm);
  alarmRef.current = alarm;
  useEffect(
    () =>
      onNativeAlarmTap(() => {
        if (ringingRef.current) return;
        const cfg = alarmRef.current;
        const key = cfg ? dueOccurrence(cfg, new Date(), 60) : null;
        setRinging({ key: key ?? `tap-${Date.now()}`, test: !key, canSnooze: Boolean(key) });
      }),
    [],
  );

  const snoozeAlarm = useCallback(() => {
    const current = ringingRef.current;
    setRinging(null);
    if (!current || current.test) return;
    snoozedKeys.current.add(current.key);
    snoozeRef.current = { key: current.key, until: Date.now() + 5 * 60_000 };
    showInApp({ title: "😴 Snoozed for 5 minutes", body: "No snooze next time. Be ready.", tone: "alarm" });
  }, []);

  // Keep an on-device copy of the latest data so the app can open offline.
  useEffect(() => {
    writeStateCache(account.username, state);
  }, [account.username, state]);

  useEffect(() => {
    if (startOffline) showToast("Offline mode — showing your last saved data 📴");
  }, [startOffline, showToast]);

  // Pass watchdog: when the ID-pass expires or is revoked, return to login.
  useEffect(() => {
    const expiresAt = account.expiresAt ? new Date(account.expiresAt).getTime() : null;
    const check = () => {
      if (expiresAt !== null && Date.now() >= expiresAt) {
        window.location.reload();
        return;
      }
      fetch("/api/auth/me", { cache: "no-store" })
        .then((res) => {
          if (res.status === 401) window.location.reload();
        })
        .catch(() => undefined);
    };
    const timer = setInterval(check, 120_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [account.expiresAt]);

  return (
    <div
      id="app-shell"
      className={`relative flex h-full min-h-0 w-full flex-col transition-colors duration-300 ${
        dark ? "app-bg" : "app-bg"
      }`}
    >
      <div className="shrink-0 px-5 pb-1.5 pt-[max(env(safe-area-inset-top),0.85rem)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/icons/icon-192.png" alt="" width={32} height={32} className="h-8 w-8 rounded-[10px]" />
            <span
              className={`text-[15.5px] font-semibold tracking-[-0.02em] ${
                dark ? "app-tx" : "app-tx"
              }`}
            >
              habits<span className="text-[var(--ac)]">.</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("you")}
            aria-label="You: theme, colour and your ID-pass"
            className="tap relative grid h-8 w-8 place-items-center rounded-full border app-line app-card2 text-[13px]"
          >
            🎨
          </button>
          <button
            type="button"
            onClick={() => setTab("stats")}
            aria-label={`Level ${xp.level}, ${xp.rank.title}, ${xp.pct}% to next level`}
            className={`tap flex items-center gap-2 rounded-full border px-2.5 py-1.5 ${
              dark ? "app-line app-card2" : "app-line app-card"
            }`}
          >
            <span
              className="grid h-[18px] w-[18px] place-items-center rounded-full text-[9px] font-bold text-[#0b0b0e]"
              style={{ background: xp.rank.color }}
            >
              {xp.rank.code}
            </span>
            <span className="flex flex-col items-start">
              <span
                className={`text-[9px] font-semibold leading-none ${
                  dark ? "app-soft" : "app-tx"
                }`}
              >
                LV {xp.level}
              </span>
              <span className="mt-[3px] block h-[3px] w-12 overflow-hidden rounded-full bg-black/15">
                <span
                  className="block h-full rounded-full transition-[width] duration-500"
                  style={{
                    width: `${xp.pct}%`,
                    background: "var(--ac)",
                  }}
                />
              </span>
            </span>
          </button>
          </div>
        </div>
      </div>

      <div ref={scrollRef} className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {tab === "today" ? (
          <TodayView
            habits={state.habits}
            today={state.today}
            day={day}
            onSelectDay={setDay}
            onToggle={toggleHabit}
            onAdd={() => setSheet({ habit: null })}
            onManage={() => setTab("habits")}
            onOpenGrid={() => setTab("grid")}
            pending={pending}
            penalties={state.penalties ?? []}
            onTogglePenalty={togglePenalty}
          />
        ) : null}

        {tab === "grid" ? (
          <HeatmapView
            habits={state.habits}
            today={state.today}
            onToggle={toggleHabit}
            onAdd={() => setSheet({ habit: null })}
            onManage={() => setTab("habits")}
            pending={pending}
          />
        ) : null}

        {tab === "stats" ? (
          <PlayerView
            habits={state.habits}
            today={state.today}
            sessions={sessions}
            penalties={state.penalties ?? []}
            onToast={showToast}
          />
        ) : null}

        {tab === "habits" ? (
          <HabitsView
            habits={state.habits}
            today={state.today}
            onAdd={() => setSheet({ habit: null })}
            onEdit={(habit) => setSheet({ habit })}
            onDelete={removeHabit}
            onQuickAdd={quickAddHabit}
            busy={saving}
          />
        ) : null}

        {tab === "you" && prefs ? (
          <YouView
            prefs={prefs}
            level={xp.level}
            rank={{ code: xp.rank.code, title: xp.rank.title, color: xp.rank.color }}
            onToast={showToast}
            onPrefsUpdated={fetchPrefs}
            onPatchPrefs={patchPrefs}
            onRestored={handleRestored}
            account={account}
          />
        ) : null}

        {/* Always mounted so the timer & sounds survive tab switches. */}
        <div className={tab === "focus" ? undefined : "hidden"}>
          <FocusView
            onToast={showToast}
            alarm={alarm}
            onAlarmChange={(patch) => void patchPrefs(patch)}
            onAlarmTest={() => setRinging({ key: "test", test: true, canSnooze: false })}
          />
        </div>
      </div>

      <BottomNav
        active={tab}
        onChange={(t) => {
          haptic(HAPTIC.tap);
          setTab(t);
        }}
        onAdd={() => setSheet({ habit: null })}
        dark={dark}
      />

      {sheet ? (
        <HabitSheet
          key={sheet.habit?.id ?? "new"}
          habit={sheet.habit}
          saving={saving}
          onClose={() => {
            if (!saving) setSheet(null);
          }}
          onSave={saveHabit}
        />
      ) : null}

      {toast && !levelUp ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-[5.4rem] z-40 flex justify-center px-5">
          <div
            className={`animate-fade rounded-full px-4 py-2.5 text-center text-[11.5px] font-semibold shadow-[0_16px_30px_-16px_rgba(0,0,0,0.9)] ${
              dark
                ? "border app-acbd app-bg app-ac-tx"
                : "app-ac app-onac"
            }`}
          >
            {toast}
          </div>
        </div>
      ) : null}

      <FocusIsland onOpenFocus={() => setTab("focus")} alarmLabel={alarm?.enabled ? alarm.time : null} />
      <InAppBanner />

      {levelUp ? (
        <LevelUpOverlay
          level={levelUp.level}
          rank={levelUp.rank}
          rankCode={levelUp.rankCode}
          totalXp={levelUp.totalXp}
          onClose={() => setLevelUp(null)}
        />
      ) : null}

      {ringing && alarm ? (
        <AlarmRinging
          mission={alarm.mission}
          level={alarm.level}
          test={ringing.test}
          canSnooze={ringing.canSnooze && !ringing.test}
          onDone={finishAlarm}
          onSnooze={snoozeAlarm}
        />
      ) : null}

    </div>
  );
}
