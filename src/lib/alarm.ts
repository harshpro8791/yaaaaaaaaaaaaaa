import type { Prefs } from "@/lib/types";

export type AlarmRepeat = "once" | "daily" | "weekdays";
export type AlarmMission = "math" | "tiles" | "mix";
export type AlarmLevel = "normal" | "hard" | "brutal";

export type AlarmConfig = {
  enabled: boolean;
  time: string; // "HH:MM"
  repeat: AlarmRepeat;
  mission: AlarmMission;
  level: AlarmLevel;
  lastFired: string | null;
};

export function alarmFromPrefs(p: Prefs): AlarmConfig {
  return {
    enabled: p.alarmEnabled,
    time: /^\d{2}:\d{2}$/.test(p.alarmTime) ? p.alarmTime : "06:30",
    repeat: (["once", "daily", "weekdays"].includes(p.alarmRepeat) ? p.alarmRepeat : "daily") as AlarmRepeat,
    mission: (["math", "tiles", "mix"].includes(p.alarmMission) ? p.alarmMission : "mix") as AlarmMission,
    level: (["normal", "hard", "brutal"].includes(p.alarmLevel) ? p.alarmLevel : "hard") as AlarmLevel,
    lastFired: p.alarmLastFired,
  };
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function localKey(d: Date, time: string) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${time}`;
}

function allowedDay(cfg: AlarmConfig, d: Date) {
  const dow = d.getDay();
  return !(cfg.repeat === "weekdays" && (dow === 0 || dow === 6));
}

/**
 * Key of the occurrence that should be ringing right now, or null. Rings up
 * to `graceMin` minutes late if the page was asleep, but never twice.
 */
export function dueOccurrence(cfg: AlarmConfig, now = new Date(), graceMin = 15): string | null {
  if (!cfg.enabled) return null;
  const [h, m] = cfg.time.split(":").map(Number);
  const occ = new Date(now);
  occ.setHours(h, m, 0, 0);
  const diff = now.getTime() - occ.getTime();
  if (diff < 0 || diff > graceMin * 60_000) return null;
  if (!allowedDay(cfg, occ)) return null;
  const key = localKey(occ, cfg.time);
  return cfg.lastFired === key ? null : key;
}

export function nextRing(cfg: AlarmConfig, now = new Date()): Date | null {
  if (!cfg.enabled) return null;
  const [h, m] = cfg.time.split(":").map(Number);
  for (let i = 0; i < 8; i += 1) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    d.setHours(h, m, 0, 0);
    if (d.getTime() <= now.getTime()) continue;
    if (!allowedDay(cfg, d)) continue;
    if (cfg.lastFired === localKey(d, cfg.time)) continue;
    return d;
  }
  return null;
}

export function untilText(target: Date | null, now = new Date()): string {
  if (!target) return "Off";
  const mins = Math.max(0, Math.round((target.getTime() - now.getTime()) / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ── Missions ───────────────────────────────────────────────────────────

export type MathProblem = { text: string; answer: number };

const rand = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

export function makeProblem(level: AlarmLevel): MathProblem {
  if (level === "normal") {
    const a = rand(12, 49);
    const b = rand(101, 499);
    return { text: `${a} × ${b}`, answer: a * b };
  }
  if (level === "hard") {
    const a = rand(12, 99);
    const b = rand(1001, 4999);
    return { text: `${a} × ${b}`, answer: a * b };
  }
  const a = rand(13, 99);
  const b = rand(1001, 9999);
  const c = rand(101, 999);
  return { text: `${a} × ${b} + ${c}`, answer: a * b + c };
}

export const MATH_COUNT: Record<AlarmLevel, number> = { normal: 1, hard: 2, brutal: 3 };
export const TILE_COUNT: Record<AlarmLevel, number> = { normal: 12, hard: 18, brutal: 25 };

// ── Ringtone ───────────────────────────────────────────────────────────
// Generated rising three-tone beep (A5 → D6 → G6), played through an <audio>
// element so it can sound even when the tab is in the background.

let ringEl: HTMLAudioElement | null = null;
let ringUrl: string | null = null;
let rampTimer: ReturnType<typeof setInterval> | null = null;
let vibeTimer: ReturnType<typeof setInterval> | null = null;

function ringtoneUrl(): string {
  const rate = 22050;
  const length = Math.floor(rate * 2.2);
  const buffer = new ArrayBuffer(44 + length * 2);
  const v = new DataView(buffer);
  const str = (o: number, t: string) => {
    for (let i = 0; i < t.length; i += 1) v.setUint8(o + i, t.charCodeAt(i));
  };
  str(0, "RIFF");
  v.setUint32(4, 36 + length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, length * 2, true);

  const beeps = [
    { start: 0, freq: 880 },
    { start: 0.28, freq: 1174.66 },
    { start: 0.56, freq: 1567.98 },
  ];
  const dur = 0.2;
  for (let i = 0; i < length; i += 1) {
    const t = i / rate;
    let sample = 0;
    for (const b of beeps) {
      const local = t - b.start;
      if (local < 0 || local > dur) continue;
      const env = Math.min(1, local / 0.006) * Math.min(1, (dur - local) / 0.025);
      const w = 2 * Math.PI * b.freq * local;
      sample += env * (Math.sin(w) + 0.32 * Math.sin(3 * w) + 0.14 * Math.sin(5 * w));
    }
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample * 0.55)) * 32767, true);
  }
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}

/** Start the alarm sound + vibration. Resolves false if autoplay was blocked. */
export async function startRinging(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!ringUrl) ringUrl = ringtoneUrl();
  if (!ringEl) {
    ringEl = new Audio(ringUrl);
    ringEl.loop = true;
    ringEl.setAttribute("playsinline", "");
  }
  ringEl.volume = 0.45;
  if (rampTimer) clearInterval(rampTimer);
  rampTimer = setInterval(() => {
    if (ringEl) ringEl.volume = Math.min(1, ringEl.volume + 0.06);
  }, 2000);
  if (vibeTimer) clearInterval(vibeTimer);
  vibrate([800, 400, 800]);
  vibeTimer = setInterval(() => vibrate([800, 400, 800]), 2200);
  try {
    await ringEl.play();
    return true;
  } catch {
    return false;
  }
}

export function stopRinging() {
  if (rampTimer) clearInterval(rampTimer);
  if (vibeTimer) clearInterval(vibeTimer);
  rampTimer = null;
  vibeTimer = null;
  ringEl?.pause();
  if (ringEl) ringEl.currentTime = 0;
  vibrate(0);
}
