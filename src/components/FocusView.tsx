"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import ProgressRing from "@/components/ProgressRing";
import { PauseIcon, PlayIcon, ResetIcon, SkipIcon } from "@/components/icons";
import Overlay from "@/components/Overlay";
import { lastNDays, toKey, todayKey, formatShort } from "@/lib/dates";
import AlarmCard from "@/components/AlarmCard";
import type { AlarmConfig } from "@/lib/alarm";
import { publishFocus, setFocusControls, setFocusRunning } from "@/lib/focus-status";
import { startKeepAlive } from "@/lib/media-session";
import { SOUND_LIST, soundEngine, type SoundId } from "@/lib/sounds";

type Props = {
  onToast: (message: string) => void;
  alarm?: AlarmConfig | null;
  onAlarmChange?: (patch: Record<string, string | boolean>) => void;
  onAlarmTest?: () => void;
};

type Mode = "pomodoro" | "free";
type Phase = "focus" | "short" | "long";
type Status = "idle" | "running" | "paused";
type FreeKind = "countdown" | "stopwatch";

type FocusSession = { id: number; mode: string; seconds: number; createdAt: string };

const FOCUS_PRESETS = [15, 25, 50];
const SHORT_PRESETS = [3, 5, 10];
const LONG_PRESETS = [10, 15, 20];
const ROUND_OPTIONS = [2, 4, 6];
const FREE_PRESETS = [10, 25, 45, 60, 90];

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatSpan(totalSec: number): string {
  if (totalSec < 60) return `${totalSec}s`;
  const h = Math.floor(totalSec / 3600);
  const m = Math.round((totalSec % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function buzz(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    /* ignore */
  }
}

function Chip({
  active,
  onClick,
  disabled,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`tap rounded-full px-3 py-1.5 text-[11.5px] font-semibold disabled:opacity-40 ${
        active ? "app-ac app-onac" : "app-card2 app-soft"
      }`}
    >
      {children}
    </button>
  );
}

function Stepper({
  value,
  min,
  max,
  step,
  unit,
  onChange,
  disabled,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Decrease"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        className="tap grid h-7 w-7 place-items-center rounded-full app-card2 text-[15px] font-semibold app-tx disabled:opacity-35"
      >
        −
      </button>
      <span className="w-12 text-center text-[12.5px] font-semibold tabular-nums app-tx">
        {value}
        {unit}
      </span>
      <button
        type="button"
        aria-label="Increase"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        className="tap grid h-7 w-7 place-items-center rounded-full app-card2 text-[15px] font-semibold app-tx disabled:opacity-35"
      >
        +
      </button>
    </div>
  );
}

export default function FocusView({ onToast, alarm, onAlarmChange, onAlarmTest }: Props) {
  const [mode, setMode] = useState<Mode>("pomodoro");
  const [phase, setPhase] = useState<Phase>("focus");
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState<Status>("idle");
  const [focusMin, setFocusMin] = useState(25);
  const [shortMin, setShortMin] = useState(5);
  const [longMin, setLongMin] = useState(15);
  const [rounds, setRounds] = useState(4);
  const [autoContinue, setAutoContinue] = useState(true);
  const [freeKind, setFreeKind] = useState<FreeKind>("countdown");
  const [freeMin, setFreeMin] = useState(25);
  const [remainingMs, setRemainingMs] = useState(25 * 60000);
  const [totalMs, setTotalMs] = useState(25 * 60000);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playing, setPlaying] = useState<SoundId[]>(() => soundEngine.getPlaying());
  const [volume, setVolume] = useState(() => soundEngine.getVolume());
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const endAtRef = useRef(0);
  const startedAtRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lockRef = useRef<{ release: () => void } | null>(null);

  // Mirror latest values for the interval callback (avoids stale closures).
  const liveRef = useRef({ mode, phase, round, focusMin, shortMin, longMin, rounds, autoContinue, freeMin, totalMs });
  liveRef.current = { mode, phase, round, focusMin, shortMin, longMin, rounds, autoContinue, freeMin, totalMs };
  const toastRef = useRef(onToast);
  toastRef.current = onToast;

  const isStopwatch = mode === "free" && freeKind === "stopwatch";
  const locked = status !== "idle";

  const phaseMs = (p: Phase) =>
    p === "focus" ? focusMin * 60000 : p === "short" ? shortMin * 60000 : longMin * 60000;

  // Keep the idle display in sync with settings.
  useEffect(() => {
    if (status !== "idle") return;
    if (isStopwatch) {
      setTotalMs(0);
      setRemainingMs(0);
      setElapsedMs(0);
      return;
    }
    const total = mode === "pomodoro" ? phaseMs(phase) : freeMin * 60000;
    setTotalMs(total);
    setRemainingMs(total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, mode, phase, focusMin, shortMin, longMin, freeMin, freeKind]);

  useEffect(() => soundEngine.subscribe(setPlaying), []);

  useEffect(() => {
    fetch("/api/focus", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { sessions?: FocusSession[] } | null) => {
        if (data?.sessions) setSessions(data.sessions);
      })
      .catch(() => undefined);
  }, []);

  useEffect(
    () => () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      try {
        lockRef.current?.release();
      } catch {
        /* ignore */
      }
    },
    [],
  );

  const stats = useMemo(() => {
    const todayStr = new Date().toDateString();
    let todaySec = 0;
    let todayCount = 0;
    for (const s of sessions) {
      if (new Date(s.createdAt).toDateString() === todayStr) {
        todaySec += s.seconds;
        todayCount += 1;
      }
    }
    return { todaySec, todayCount, total: sessions.length };
  }, [sessions]);


  const history = useMemo(() => {
    const map = new Map<string, { sec: number; count: number; pomo: number; free: number }>();
    for (const s of sessions) {
      const key = toKey(new Date(s.createdAt));
      const g = map.get(key) ?? { sec: 0, count: 0, pomo: 0, free: 0 };
      g.sec += s.seconds;
      g.count += 1;
      if (s.mode === "pomodoro") g.pomo += 1;
      else g.free += 1;
      map.set(key, g);
    }
    const days = [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 30);
    const bars = lastNDays(todayKey(), 14).map((d) => ({ day: d, sec: map.get(d)?.sec ?? 0 }));
    const maxSec = Math.max(1, ...bars.map((b) => b.sec));
    return { days, bars, maxSec };
  }, [sessions]);

  const stopTicker = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const lockScreen = async () => {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: string) => Promise<{ release: () => void }> };
      };
      if (nav.wakeLock) {
        lockRef.current = await nav.wakeLock.request("screen");
      }
    } catch {
      /* unsupported — fine */
    }
  };

  const unlockScreen = () => {
    try {
      lockRef.current?.release();
    } catch {
      /* ignore */
    }
    lockRef.current = null;
  };

  const logSession = async (modeLabel: string, seconds: number) => {
    try {
      const res = await fetch("/api/focus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: modeLabel, seconds }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { id: number };
      setSessions((prev) => [
        { id: data.id, mode: modeLabel, seconds, createdAt: new Date().toISOString() },
        ...prev,
      ]);
    } catch {
      /* offline — timer still worked */
    }
  };

  const startTicker = (durationMs: number, onDone: () => void) => {
    stopTicker();
    endAtRef.current = Date.now() + durationMs;
    intervalRef.current = setInterval(() => {
      const left = endAtRef.current - Date.now();
      if (left <= 0) {
        stopTicker();
        setRemainingMs(0);
        onDone();
      } else {
        setRemainingMs(left);
      }
    }, 250);
  };

  const goIdle = (nextTotal: number) => {
    setStatus("idle");
    setFocusRunning(false);
    unlockScreen();
    setTotalMs(nextTotal);
    setRemainingMs(nextTotal);
  };

  const transitionTo = (next: Phase) => {
    const s = liveRef.current;
    const total = next === "focus" ? s.focusMin * 60000 : next === "short" ? s.shortMin * 60000 : s.longMin * 60000;
    setPhase(next);
    setTotalMs(total);
    setRemainingMs(total);
    setStatus("running");
    setFocusRunning(true);
    startTicker(total, completeRef.current);
  };

  const completeRef = useRef(() => {});
  completeRef.current = () => {
    const s = liveRef.current;
    const toast = toastRef.current;

    if (s.mode === "free") {
      const seconds = Math.max(5, Math.round((s.totalMs || s.freeMin * 60000) / 1000));
      soundEngine.chime("focus");
      buzz([80, 60, 120]);
      void logSession("free", seconds);
      toast("Free focus complete 🎉");
      goIdle(s.freeMin * 60000);
      return;
    }

    if (s.phase === "focus") {
      soundEngine.chime("focus");
      buzz([80, 60, 120]);
      void logSession("pomodoro", s.focusMin * 60);
      const done = s.round + 1;
      const cycleDone = done >= s.rounds;
      const next: Phase = cycleDone ? "long" : "short";
      setRound(done);
      toast(
        cycleDone
          ? `Set of ${s.rounds} done! Long break 🌙`
          : `Focus ${done}/${s.rounds} done! Break 🌿`,
      );
      if (s.autoContinue) {
        transitionTo(next);
      } else {
        setPhase(next);
        goIdle(next === "long" ? s.longMin * 60000 : s.shortMin * 60000);
      }
      return;
    }

    // A break finished → back to focus.
    soundEngine.chime("break");
    buzz(60);
    const wasLong = s.phase === "long";
    if (wasLong) setRound(0);
    toast(wasLong ? "Fresh set — let's focus 🔥" : "Break over — back to focus 🔥");
    if (s.autoContinue) {
      transitionTo("focus");
    } else {
      setPhase("focus");
      goIdle(s.focusMin * 60000);
    }
  };

  const start = () => {
    buzz(12);
    void startKeepAlive();
    if (isStopwatch) {
      startedAtRef.current = Date.now() - elapsedMs;
      stopTicker();
      intervalRef.current = setInterval(() => {
        setElapsedMs(Date.now() - startedAtRef.current);
      }, 250);
      setStatus("running");
      setFocusRunning(true);
      void lockScreen();
      return;
    }
    const total = status === "paused" ? remainingMs : mode === "pomodoro" ? phaseMs(phase) : freeMin * 60000;
    if (status !== "paused") {
      setTotalMs(total);
      setRemainingMs(total);
    }
    setStatus("running");
    setFocusRunning(true);
    void lockScreen();
    startTicker(status === "paused" ? remainingMs : total, completeRef.current);
  };

  const pause = () => {
    stopTicker();
    if (!isStopwatch) {
      setRemainingMs(Math.max(0, endAtRef.current - Date.now()));
    }
    setStatus("paused");
    setFocusRunning(false);
    unlockScreen();
  };

  const resetAll = () => {
    stopTicker();
    unlockScreen();
    setFocusRunning(false);
    setStatus("idle");
    setPhase("focus");
    setRound(0);
    setElapsedMs(0);
  };

  const skip = () => {
    const s = liveRef.current;
    stopTicker();
    unlockScreen();
    setFocusRunning(false);
    setStatus("idle");

    if (s.mode === "free") {
      if (isStopwatch && elapsedMs >= 30000) {
        void logSession("free", Math.floor(elapsedMs / 1000));
        toastRef.current("Focus session logged ✓");
      } else {
        toastRef.current("Timer reset");
      }
      setElapsedMs(0);
      return;
    }

    if (s.phase === "focus") {
      const done = Math.min(s.round + 1, s.rounds);
      const next: Phase = done >= s.rounds ? "long" : "short";
      setRound(done);
      setPhase(next);
      toastRef.current("Skipped ⏭");
    } else {
      if (s.phase === "long") setRound(0);
      setPhase("focus");
      toastRef.current("Skipped ⏭");
    }
  };

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    if (locked) {
      onToast("Reset the timer to switch mode");
      return;
    }
    resetAll();
    setMode(next);
  };

  const switchFreeKind = (next: FreeKind) => {
    if (next === freeKind) return;
    if (locked) {
      onToast("Reset the timer to switch");
      return;
    }
    setFreeKind(next);
  };

  const ringColor =
    mode === "free" ? "var(--ac)" : phase === "focus" ? "var(--ac)" : phase === "short" ? "#4ade80" : "#6dc2ff";

  const phaseLabel =
    mode === "free"
      ? freeKind === "countdown"
        ? "Free focus"
        : "Stopwatch"
      : phase === "focus"
        ? `Focus · session ${Math.min(round + 1, rounds)} of ${rounds}`
        : phase === "short"
          ? "Short break"
          : "Long break";

  const shownMs = isStopwatch ? elapsedMs : remainingMs;

  // Share live timer state with the Focus Island + system media controls.
  useEffect(() => {
    publishFocus({
      status,
      mode,
      phaseLabel,
      remainingMs,
      totalMs,
      elapsedMs,
      stopwatch: isStopwatch,
    });
  }, [status, mode, phaseLabel, remainingMs, totalMs, elapsedMs, isStopwatch]);

  const controlsRef = useRef({ start, pause, resetAll, status });
  controlsRef.current = { start, pause, resetAll, status };
  useEffect(() => {
    setFocusControls({
      toggle: () => (controlsRef.current.status === "running" ? controlsRef.current.pause() : controlsRef.current.start()),
      reset: () => controlsRef.current.resetAll(),
    });
    return () => setFocusControls(null);
  }, []);
  const pct = isStopwatch ? 100 : totalMs > 0 ? (remainingMs / totalMs) * 100 : 0;

  return (
    <div
      className="animate-rise min-h-full px-5 pb-6 pt-2 app-tx"
      style={{ background: "var(--bg)" }}
    >
      <header className="flex items-center justify-between py-2">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.01em]">Focus</h1>
          <p className="text-[10.5px] app-soft">Deep work mode 🎧</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="tap flex items-center gap-1 rounded-full app-card2 px-2.5 py-1.5 text-[11px] font-semibold app-soft"
          >
            📜 History
          </button>
          <div className="flex items-center gap-1.5 rounded-full app-card2 px-2.5 py-1.5 text-[11px] font-semibold app-ac-tx">
            🎯 {formatSpan(stats.todaySec)}
          </div>
        </div>
      </header>

      {/* Mode switch */}
      <div className="mt-2 grid grid-cols-2 gap-1 rounded-2xl app-card2 p-1" role="tablist" aria-label="Timer mode">
        {(["pomodoro", "free"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`tap rounded-xl py-2 text-[12.5px] font-semibold ${
              mode === m ? "app-ac app-onac" : "app-soft"
            }`}
          >
            {m === "pomodoro" ? "🍅 Pomodoro" : "⏱ Free timer"}
          </button>
        ))}
      </div>

      {/* Timer ring */}
      <section className="mt-5 flex flex-col items-center" aria-label="Timer">
        <ProgressRing value={pct} size={212} stroke={11} track="var(--card2)" color={ringColor}>
          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: ringColor }}>
              {status === "running" ? "Focusing" : status === "paused" ? "Paused" : "Ready"}
            </p>
            <p className="mt-1 text-[46px] font-semibold leading-none tracking-tight tabular-nums">
              {formatClock(shownMs)}
            </p>
            <p className="mt-2 text-[11px] font-medium app-soft">{phaseLabel}</p>
          </div>
        </ProgressRing>

        {mode === "pomodoro" ? (
          <div className="mt-3 flex items-center gap-1.5" aria-label={`${round} of ${rounds} sessions done`}>
            {Array.from({ length: rounds }).map((_, i) => (
              <span
                key={i}
                className="h-2 w-2 rounded-full"
                style={{ background: i < round ? "var(--ac)" : "rgba(255,255,255,0.15)" }}
              />
            ))}
          </div>
        ) : null}

        {/* Controls */}
        <div className="mt-4 flex items-center gap-5">
          <button
            type="button"
            onClick={resetAll}
            aria-label="Reset timer"
            className="tap grid h-12 w-12 place-items-center rounded-full app-card2 app-soft"
          >
            <ResetIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => (status === "running" ? pause() : start())}
            aria-label={status === "running" ? "Pause" : "Start"}
            className="tap grid h-[76px] w-[76px] place-items-center rounded-full app-ac app-onac shadow-[0_18px_40px_-14px_color-mix(in srgb, var(--ac) 70%, transparent)]"
          >
            {status === "running" ? (
              <PauseIcon className="h-7 w-7" />
            ) : (
              <PlayIcon className="ml-1 h-7 w-7" />
            )}
          </button>
          <button
            type="button"
            onClick={skip}
            aria-label={isStopwatch ? "Finish and log" : "Skip phase"}
            className="tap grid h-12 w-12 place-items-center rounded-full app-card2 app-soft"
          >
            <SkipIcon className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2.5 text-[10px] app-faint">
          {isStopwatch
            ? "⏭ finishes & logs your session"
            : "Timer & sound keep running if you switch tabs"}
        </p>
      </section>

      {/* Settings */}
      <section className="mt-4 rounded-[22px] app-card p-4" aria-label="Timer settings">
        {locked ? (
          <p className="py-1 text-center text-[11.5px] app-soft">
            ⏳ Timer is live — reset it to change settings
          </p>
        ) : mode === "pomodoro" ? (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold app-soft">Focus</span>
              <div className="flex items-center gap-1.5">
                {FOCUS_PRESETS.map((m) => (
                  <Chip key={m} active={focusMin === m} onClick={() => setFocusMin(m)}>
                    {m}m
                  </Chip>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold app-soft">Short break</span>
              <div className="flex items-center gap-1.5">
                {SHORT_PRESETS.map((m) => (
                  <Chip key={m} active={shortMin === m} onClick={() => setShortMin(m)}>
                    {m}m
                  </Chip>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold app-soft">Long break</span>
              <div className="flex items-center gap-1.5">
                {LONG_PRESETS.map((m) => (
                  <Chip key={m} active={longMin === m} onClick={() => setLongMin(m)}>
                    {m}m
                  </Chip>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold app-soft">Sessions per set</span>
              <div className="flex items-center gap-1.5">
                {ROUND_OPTIONS.map((r) => (
                  <Chip
                    key={r}
                    active={rounds === r}
                    onClick={() => {
                      setRounds(r);
                      setRound(0);
                    }}
                  >
                    ×{r}
                  </Chip>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoContinue((v) => !v)}
              aria-pressed={autoContinue}
              className="tap flex w-full items-center justify-between rounded-2xl app-card2 px-3 py-2.5"
            >
              <span className="text-[12px] font-semibold app-soft">
                Auto-continue breaks & focus
              </span>
              <span
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  autoContinue ? "app-ac" : "app-card2"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                    autoContinue ? "left-[22px]" : "left-0.5"
                  }`}
                />
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-1 rounded-xl app-card2 p-1">
              {(["countdown", "stopwatch"] as FreeKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => switchFreeKind(k)}
                  aria-pressed={freeKind === k}
                  className={`tap rounded-lg py-1.5 text-[11.5px] font-semibold ${
                    freeKind === k ? "app-card2 app-tx" : "app-soft"
                  }`}
                >
                  {k === "countdown" ? "Countdown" : "Stopwatch"}
                </button>
              ))}
            </div>
            {freeKind === "countdown" ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold app-soft">Duration</span>
                <Stepper value={freeMin} min={5} max={180} step={5} unit="m" onChange={setFreeMin} />
              </div>
            ) : (
              <p className="text-center text-[11.5px] app-soft">
                Open-ended — press ⏭ when done to log it
              </p>
            )}
            {freeKind === "countdown" ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {FREE_PRESETS.map((m) => (
                  <Chip key={m} active={freeMin === m} onClick={() => setFreeMin(m)}>
                    {m}m
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Sounds */}
      <section className="mt-4 rounded-[22px] app-card p-4" aria-label="Background sounds">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-semibold">Background sound</h2>
            <p className="mt-0.5 text-[10.5px] app-soft">Tap to mix · plays in background</p>
          </div>
          {playing.length > 0 ? (
            <button
              type="button"
              onClick={() => soundEngine.stopAll()}
              className="tap rounded-full app-card2 px-2.5 py-1 text-[10.5px] font-semibold app-soft"
            >
              🔇 Stop all
            </button>
          ) : null}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {SOUND_LIST.map((sound) => {
            const on = playing.includes(sound.id);
            return (
              <button
                key={sound.id}
                type="button"
                onClick={() => {
                  void startKeepAlive();
                  void soundEngine.toggle(sound.id);
                }}
                aria-pressed={on}
                className={`tap flex items-center gap-2.5 rounded-2xl border p-2.5 text-left ${
                  on ? "app-acbd app-acsoft" : "app-line app-card"
                }`}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl app-card2 text-[18px]">
                  {sound.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-semibold leading-tight">
                    {sound.name}
                  </span>
                  <span className="block truncate text-[9.5px] app-soft">{sound.hint}</span>
                </span>
                {on ? (
                  <span className="flex h-4 shrink-0 items-end gap-[2.5px]" aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="eq-bar h-4 w-[3px] rounded-full app-ac"
                        style={{ animationDelay: `${i * 160}ms` }}
                      />
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {playing.length > 0 ? (
          <div className="mt-3 flex items-center gap-2.5 rounded-2xl app-card2 px-3 py-2.5">
            <span className="text-[13px]">🔈</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                setVolume(v);
                soundEngine.setVolume(v);
              }}
              aria-label="Sound volume"
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full app-card2 accent-[var(--ac)]"
            />
            <span className="w-9 text-right text-[11px] font-semibold tabular-nums app-soft">
              {Math.round(volume * 100)}%
            </span>
          </div>
        ) : (
          <p className="mt-3 text-center text-[10.5px] app-faint">
            🎧 Try 40Hz focus + rain for deep study
          </p>
        )}
      </section>

      {alarm && onAlarmChange && onAlarmTest ? (
        <AlarmCard config={alarm} onChange={onAlarmChange} onTest={onAlarmTest} />
      ) : null}

      {/* Stats */}
      <section className="mt-4 grid grid-cols-3 gap-2" aria-label="Focus stats">
        {[
          { label: "Today", value: formatSpan(stats.todaySec), icon: "🎯" },
          { label: "Sessions", value: String(stats.todayCount), icon: "🍅" },
          { label: "All-time", value: String(stats.total), icon: "🔥" },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl app-card p-3 text-center">
            <p className="text-[13px]">{card.icon}</p>
            <p className="mt-1 text-[17px] font-semibold leading-none tabular-nums">{card.value}</p>
            <p className="mt-1 text-[9.5px] font-medium uppercase tracking-[0.1em] app-soft">
              {card.label}
            </p>
          </div>
        ))}
      </section>


      {showHistory ? (
        <Overlay>
          <div className="absolute inset-0 z-[70] flex flex-col bg-black/90 px-4 pb-4 pt-[max(env(safe-area-inset-top),0.9rem)]">
            <div className="flex items-center justify-between pb-3">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.26em] app-ac-tx">Focus log</p>
                <h4 className="text-[17px] font-semibold app-tx">Past days</h4>
              </div>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                aria-label="Close history"
                className="tap grid h-8 w-8 place-items-center rounded-full app-card2 app-tx"
              >
                ✕
              </button>
            </div>

            <div className="rounded-2xl app-card p-3">
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] app-soft">Last 14 days</p>
              <div className="mt-2 flex items-end gap-1">
                {history.bars.map((b) => (
                  <div key={b.day} className="flex flex-1 flex-col items-center gap-1">
                    <div className="flex h-14 w-full items-end">
                      <div
                        className="w-full rounded-[3px]"
                        style={{
                          height: `${Math.max(4, (b.sec / history.maxSec) * 100)}%`,
                          background: b.sec > 0 ? "linear-gradient(180deg,var(--ac),var(--ac2))" : "rgba(255,255,255,0.08)",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="no-scrollbar mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto">
              {history.days.length === 0 ? (
                <p className="py-8 text-center text-[12px] app-soft">No focus sessions yet. Start a timer!</p>
              ) : (
                history.days.map(([day, g]) => (
                  <div key={day} className="flex items-center gap-3 rounded-2xl app-card px-3 py-2.5">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl app-acsoft text-[13px]">🎧</div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-semibold app-tx">{formatShort(day)}</p>
                      <p className="text-[9.5px] app-soft">
                        {g.count} session{g.count === 1 ? "" : "s"} · {g.pomo}🍅 {g.free}⏱
                      </p>
                    </div>
                    <p className="text-[14px] font-semibold app-ac-tx tabular-nums">{formatSpan(g.sec)}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </Overlay>
      ) : null}
      <p className="mt-4 pb-2 text-center text-[10px] leading-relaxed app-faint">
        Only focus time is logged — breaks are guilt-free 😌
      </p>
    </div>
  );
}
