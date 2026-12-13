// Offline backend for the Android app.
//
// In the APK there is no server: every fetch("/api/...") made by the UI is
// answered right here on the device, with the same rules as the web API.
// Each ID-pass gets its own private data, stored in IndexedDB.

import { addDays, isValidKey, toKey, todayKey } from "@/lib/dates";
import { defaultPrefs } from "@/lib/default-prefs";
import { HABIT_COLORS } from "@/lib/habit-utils";
import { canonicalId } from "@/lib/license";
import { pickPenalty } from "@/lib/penalties";
import { PLANS, planOf } from "@/lib/plans";
import { normalizeAccent, THEMES } from "@/lib/themes";
import type { Penalty, Prefs } from "@/lib/types";
import { isAttr } from "@/lib/xp";

export type KV = {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
};

export type LocalLicense = {
  id: string;
  plan: "trial" | "hunter" | "monarch";
  isAdmin: boolean;
  activatedAt: string | null;
  expiresAt: string | null;
};

type HabitRow = {
  id: number;
  name: string;
  emoji: string;
  color: string;
  attr: string;
  goal: number;
  sortOrder: number;
  archived: boolean;
  createdAt: string;
};

type NoteRow = {
  id: number;
  title: string;
  body: string;
  thumb: string | null;
  hasImage: boolean;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
};

type Core = {
  version: 1;
  seq: number;
  habits: HabitRow[];
  logs: Record<string, Record<string, number>>;
  focus: Array<{ id: number; mode: string; seconds: number; createdAt: string }>;
  measurements: Array<{ id: number; day: string; kind: string; value: number }>;
  penalties: Penalty[];
  notes: NoteRow[];
  prefs: Prefs;
  meta: Record<string, string>;
  passes: Array<{ id: number; username: string; plan: string; createdAt: string; disabled: boolean }>;
};

type Json = Record<string, unknown>;

const MAX_IMAGE = 700_000;
const MAX_THUMB = 80_000;
const MODES = ["dark", "light"];
const REPEATS = ["once", "daily", "weekdays"];
const MISSIONS = ["math", "tiles", "mix"];
const LEVELS = ["normal", "hard", "brutal"];
const METRIC_RANGES: Record<string, [number, number]> = {
  weight: [20, 300],
  sleep: [0, 24],
  water: [0, 15],
  mood: [1, 5],
  energy: [1, 5],
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const bad = (error: string, status = 400) => json({ error }, status);
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const isImage = (v: unknown, max: number): v is string => typeof v === "string" && v.startsWith("data:image/") && v.length <= max;

function validTimeZone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function emptyCore(username: string): Core {
  return {
    version: 1,
    seq: 0,
    habits: [],
    logs: {},
    focus: [],
    measurements: [],
    penalties: [],
    notes: [],
    prefs: defaultPrefs(username),
    meta: {},
    passes: [],
  };
}

export function createLocalApi(kv: KV, license: LocalLicense) {
  const coreKey = `core:${license.id}`;
  const imgKey = (id: number) => `img:${license.id}:${id}`;
  let core: Core | null = null;
  let chain: Promise<void> = Promise.resolve();

  async function load(): Promise<Core> {
    if (!core) {
      const stored = await kv.get<Core>(coreKey);
      core = stored ? { ...emptyCore(license.id), ...stored, prefs: { ...defaultPrefs(license.id), ...stored.prefs } } : emptyCore(license.id);
    }
    return core;
  }

  function save(): Promise<void> {
    const snapshot = core;
    chain = chain.then(() => kv.set(coreKey, snapshot)).catch(() => undefined);
    return chain;
  }

  const nextId = (c: Core) => {
    c.seq += 1;
    return c.seq;
  };

  function expired() {
    return Boolean(license.expiresAt && Date.now() >= new Date(license.expiresAt).getTime());
  }

  function account() {
    return {
      username: license.id,
      plan: license.plan,
      planLabel: PLANS[license.plan].label,
      isAdmin: license.isAdmin,
      activatedAt: license.activatedAt,
      expiresAt: license.expiresAt,
    };
  }

  function habitDto(c: Core, h: HabitRow) {
    return { ...h, logs: { ...(c.logs[String(h.id)] ?? {}) } };
  }

  function ensurePenalties(c: Core, day: string): boolean {
    if (c.meta.penaltiesGenerated === day) return false;
    const yesterday = addDays(day, -1);
    for (const h of c.habits) {
      if (h.archived || toKey(new Date(h.createdAt)) >= yesterday) continue; // grace period
      const count = c.logs[String(h.id)]?.[yesterday] ?? 0;
      if (count >= Math.max(1, h.goal)) continue;
      if (c.penalties.some((p) => p.day === day && p.habitId === h.id)) continue;
      c.penalties.push({ id: nextId(c), day, habitId: h.id, habitName: h.name, task: pickPenalty(h.attr, h.id, day), done: false });
    }
    c.meta.penaltiesGenerated = day;
    return true;
  }

  function publicPrefs(p: Prefs) {
    return { ...p, accent: normalizeAccent(p.accent) };
  }

  async function fullNote(n: NoteRow) {
    const image = n.hasImage ? ((await kv.get<string>(imgKey(n.id))) ?? null) : null;
    return { ...n, image };
  }

  async function wipeData(c: Core) {
    for (const n of c.notes) if (n.hasImage) await kv.del(imgKey(n.id));
    c.habits = [];
    c.logs = {};
    c.focus = [];
    c.measurements = [];
    c.penalties = [];
    c.notes = [];
    delete c.meta.penaltiesGenerated;
  }

  async function route(method: string, path: string, query: URLSearchParams, body: Json): Promise<Response> {
    if (path === "/api/health") return json({ ok: true });
    if (expired()) return json({ error: "Your ID-pass has expired.", reason: "expired" }, 401);
    const c = await load();
    let m: RegExpMatchArray | null;

    // ── account ──
    if (path === "/api/auth/me" && method === "GET") return json({ account: account() });

    // ── state ──
    if (path === "/api/state" && method === "GET") {
      const requested = query.get("day");
      const day = isValidKey(requested) ? requested : todayKey();
      if (ensurePenalties(c, day)) await save();
      const from = addDays(day, -13);
      return json({
        habits: c.habits
          .filter((h) => !h.archived)
          .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
          .map((h) => habitDto(c, h)),
        today: day,
        penalties: c.penalties
          .filter((p) => p.day >= from)
          .sort((a, b) => (a.day === b.day ? a.id - b.id : b.day.localeCompare(a.day))),
      });
    }

    // ── habits ──
    if (path === "/api/habits" && method === "POST") {
      const name = str(body.name).trim().replace(/\s+/g, " ");
      if (!name || name.length > 60) return bad("Give your habit a name (60 characters max).");
      const goalRaw = num(body.goal ?? 1, 1);
      const habit: HabitRow = {
        id: nextId(c),
        name,
        emoji: typeof body.emoji === "string" && body.emoji.length <= 8 ? body.emoji : "✨",
        color: typeof body.color === "string" && HABIT_COLORS.some((x) => x.id === body.color) ? body.color : "lime",
        attr: typeof body.attr === "string" && isAttr(body.attr) ? body.attr : "core",
        goal: Math.min(12, Math.max(1, Math.round(goalRaw))),
        sortOrder: c.habits.reduce((max, h) => Math.max(max, h.sortOrder), -1) + 1,
        archived: false,
        createdAt: new Date().toISOString(),
      };
      c.habits.push(habit);
      await save();
      return json({ habit: habitDto(c, habit) }, 201);
    }
    if ((m = path.match(/^\/api\/habits\/(\d+)$/))) {
      const id = Number(m[1]);
      const habit = c.habits.find((h) => h.id === id);
      if (!habit) return bad("Habit not found.", 404);
      if (method === "DELETE") {
        c.habits = c.habits.filter((h) => h.id !== id);
        delete c.logs[String(id)];
        c.penalties = c.penalties.filter((p) => p.habitId !== id);
        await save();
        return json({ ok: true });
      }
      if (method === "PATCH") {
        if (body.name !== undefined) {
          const name = str(body.name).trim().replace(/\s+/g, " ");
          if (!name || name.length > 60) return bad("Habit name must be 1-60 characters.");
          habit.name = name;
        }
        if (body.emoji !== undefined) {
          if (typeof body.emoji !== "string" || body.emoji.length > 8) return bad("Invalid icon.");
          habit.emoji = body.emoji;
        }
        if (body.color !== undefined) {
          if (typeof body.color !== "string" || !HABIT_COLORS.some((x) => x.id === body.color)) return bad("Invalid colour.");
          habit.color = body.color;
        }
        if (body.attr !== undefined) {
          if (typeof body.attr !== "string" || !isAttr(body.attr)) return bad("Invalid attribute.");
          habit.attr = body.attr;
        }
        if (body.goal !== undefined) {
          const goal = Number(body.goal);
          if (!Number.isFinite(goal)) return bad("Invalid goal.");
          habit.goal = Math.min(12, Math.max(1, Math.round(goal)));
        }
        if (body.archived !== undefined) habit.archived = Boolean(body.archived);
        await save();
        return json({ ok: true });
      }
    }
    if ((m = path.match(/^\/api\/habits\/(\d+)\/log$/)) && method === "POST") {
      const id = Number(m[1]);
      const habit = c.habits.find((h) => h.id === id);
      if (!habit) return bad("Habit not found.", 404);
      const day = str(body.day);
      if (!isValidKey(day)) return bad("A valid day is required.");
      const goal = Math.max(1, habit.goal);
      const logs = (c.logs[String(id)] ??= {});
      const current = logs[day] ?? 0;
      if (current >= goal) {
        delete logs[day];
        await save();
        return json({ count: 0, goal });
      }
      logs[day] = current + 1;
      await save();
      return json({ count: current + 1, goal });
    }

    // ── focus ──
    if (path === "/api/focus") {
      if (method === "GET") return json({ sessions: [...c.focus].sort((a, b) => b.id - a.id).slice(0, 200) });
      if (method === "POST") {
        const mode = body.mode === "free" || body.mode === "pomodoro" ? body.mode : null;
        const seconds = Math.round(Number(body.seconds));
        if (!mode || !Number.isFinite(seconds) || seconds < 5 || seconds > 12 * 3600) return bad("Invalid focus session.");
        const row = { id: nextId(c), mode, seconds, createdAt: new Date().toISOString() };
        c.focus.push(row);
        await save();
        return json({ ok: true, id: row.id }, 201);
      }
    }

    // ── notebook ──
    if (path === "/api/notes") {
      if (method === "GET") {
        const notes = [...c.notes]
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))
          .map((n) => ({ ...n, image: null }));
        return json({ notes });
      }
      if (method === "POST") {
        const title = str(body.title).trim().slice(0, 80);
        const text = str(body.body).slice(0, 6000);
        const image = isImage(body.image, MAX_IMAGE) ? body.image : null;
        const thumb = image && isImage(body.thumb, MAX_THUMB) ? body.thumb : null;
        if (!text.trim() && !image && !title) return bad("Write something or attach a photo first.");
        const now = new Date().toISOString();
        const note: NoteRow = { id: nextId(c), title: title || "Untitled page", body: text, thumb, hasImage: Boolean(image), pinned: false, createdAt: now, updatedAt: now };
        if (image) await kv.set(imgKey(note.id), image);
        c.notes.push(note);
        await save();
        return json({ note: { ...note, image: null } }, 201);
      }
    }
    if ((m = path.match(/^\/api\/notes\/(\d+)$/))) {
      const id = Number(m[1]);
      const note = c.notes.find((n) => n.id === id);
      if (!note) return bad("Page not found.", 404);
      if (method === "GET") return json({ note: await fullNote(note) });
      if (method === "DELETE") {
        c.notes = c.notes.filter((n) => n.id !== id);
        if (note.hasImage) await kv.del(imgKey(id));
        await save();
        return json({ ok: true });
      }
      if (method === "PATCH") {
        if (typeof body.title === "string") note.title = body.title.trim().slice(0, 80) || "Untitled page";
        if (typeof body.body === "string") note.body = body.body.slice(0, 6000);
        if (body.image === null) {
          if (note.hasImage) await kv.del(imgKey(id));
          note.hasImage = false;
          note.thumb = null;
        } else if (typeof body.image === "string" && body.image.startsWith("data:image/")) {
          if (body.image.length > MAX_IMAGE) return bad("Photo is too large.");
          await kv.set(imgKey(id), body.image);
          note.hasImage = true;
        }
        if (isImage(body.thumb, MAX_THUMB) && note.hasImage) note.thumb = body.thumb;
        if (typeof body.pinned === "boolean") note.pinned = body.pinned;
        note.updatedAt = new Date().toISOString();
        await save();
        return json({ note: { ...note, image: null } });
      }
    }

    // ── measurements ──
    if (path === "/api/measurements") {
      if (method === "GET") {
        const rows = [...c.measurements].sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id).slice(0, 400);
        return json({ measurements: rows });
      }
      if (method === "POST") {
        const kind = str(body.kind);
        const range = METRIC_RANGES[kind];
        if (!range) return bad("Unknown metric.");
        const day = isValidKey(str(body.day)) ? str(body.day) : todayKey();
        const value = Number(body.value);
        if (!Number.isFinite(value) || value < range[0] || value > range[1]) {
          return bad(`Value must be between ${range[0]} and ${range[1]}.`);
        }
        const rounded = Math.round(value * 10) / 10;
        let row = c.measurements.find((x) => x.day === day && x.kind === kind);
        if (row) row.value = rounded;
        else {
          row = { id: nextId(c), day, kind, value: rounded };
          c.measurements.push(row);
        }
        await save();
        return json({ measurement: row }, 201);
      }
    }

    // ── preferences ──
    if (path === "/api/prefs") {
      if (method === "GET") return json({ prefs: publicPrefs(c.prefs) });
      if (method === "PATCH") {
        const p = c.prefs;
        if (typeof body.mode === "string" && MODES.includes(body.mode)) p.mode = body.mode;
        if (typeof body.accent === "string") {
          const norm = normalizeAccent(body.accent);
          if (THEMES.some((t) => t.id === norm)) p.accent = norm;
        }
        if (typeof body.username === "string" && body.username.trim()) p.username = body.username.trim().slice(0, 24);
        if (typeof body.notifyEnabled === "boolean") p.notifyEnabled = body.notifyEnabled;
        if (typeof body.hapticsEnabled === "boolean") p.hapticsEnabled = body.hapticsEnabled;
        if (typeof body.tz === "string" && body.tz.length <= 64 && validTimeZone(body.tz)) p.tz = body.tz;
        if (typeof body.alarmEnabled === "boolean") p.alarmEnabled = body.alarmEnabled;
        if (typeof body.alarmTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.alarmTime)) p.alarmTime = body.alarmTime;
        if (typeof body.alarmRepeat === "string" && REPEATS.includes(body.alarmRepeat)) p.alarmRepeat = body.alarmRepeat;
        if (typeof body.alarmMission === "string" && MISSIONS.includes(body.alarmMission)) p.alarmMission = body.alarmMission;
        if (typeof body.alarmLevel === "string" && LEVELS.includes(body.alarmLevel)) p.alarmLevel = body.alarmLevel;
        if (body.alarmLastFired === null || (typeof body.alarmLastFired === "string" && body.alarmLastFired.length <= 32)) {
          p.alarmLastFired = (body.alarmLastFired as string | null) ?? null;
        }
        await save();
        return json({ prefs: publicPrefs(p) });
      }
    }

    // ── penalties ──
    if ((m = path.match(/^\/api\/penalties\/(\d+)$/)) && method === "PATCH") {
      if (typeof body.done !== "boolean") return bad("done must be true/false.");
      const penalty = c.penalties.find((p) => p.id === Number(m![1]));
      if (!penalty) return bad("Penalty not found.", 404);
      penalty.done = body.done;
      await save();
      return json({ penalty });
    }

    // ── backup / restore / reset ──
    if (path === "/api/backup" && method === "GET") {
      return json({
        version: 2,
        exportedAt: new Date().toISOString(),
        habits: c.habits,
        habitLogs: Object.entries(c.logs).flatMap(([habitId, days]) =>
          Object.entries(days).map(([day, count]) => ({ habitId: Number(habitId), day, count })),
        ),
        notes: await Promise.all(c.notes.map(fullNote)),
        measurements: c.measurements,
        focusSessions: c.focus,
        prefs: { mode: c.prefs.mode, accent: c.prefs.accent },
      });
    }
    if (path === "/api/backup" && method === "POST") {
      if (!Array.isArray(body.habits)) return bad("That file is not a valid backup.");
      await wipeData(c);
      const idMap = new Map<number, number>();
      for (const raw of body.habits as Json[]) {
        const id = nextId(c);
        idMap.set(num(raw.id, -1), id);
        c.habits.push({
          id,
          name: str(raw.name, "Habit").slice(0, 60),
          emoji: str(raw.emoji, "✨").slice(0, 8),
          color: str(raw.color, "lime"),
          attr: str(raw.attr, "core"),
          goal: Math.min(12, Math.max(1, num(raw.goal, 1))),
          sortOrder: num(raw.sortOrder, 0),
          archived: Boolean(raw.archived),
          createdAt: str(raw.createdAt, new Date().toISOString()),
        });
      }
      for (const raw of (Array.isArray(body.habitLogs) ? body.habitLogs : []) as Json[]) {
        const habitId = idMap.get(num(raw.habitId, -1));
        const day = str(raw.day).slice(0, 10);
        if (!habitId || !isValidKey(day)) continue;
        (c.logs[String(habitId)] ??= {})[day] = Math.max(1, num(raw.count, 1));
      }
      for (const raw of (Array.isArray(body.notes) ? body.notes : []) as Json[]) {
        const id = nextId(c);
        const image = isImage(raw.image, MAX_IMAGE) ? raw.image : null;
        if (image) await kv.set(imgKey(id), image);
        c.notes.push({
          id,
          title: str(raw.title, "Untitled page").slice(0, 80),
          body: str(raw.body).slice(0, 6000),
          thumb: image && isImage(raw.thumb, MAX_THUMB) ? raw.thumb : null,
          hasImage: Boolean(image),
          pinned: Boolean(raw.pinned),
          createdAt: str(raw.createdAt, new Date().toISOString()),
          updatedAt: str(raw.updatedAt, new Date().toISOString()),
        });
      }
      for (const raw of (Array.isArray(body.measurements) ? body.measurements : []) as Json[]) {
        const day = str(raw.day).slice(0, 10);
        const kind = str(raw.kind);
        if (!isValidKey(day) || !METRIC_RANGES[kind] || c.measurements.some((x) => x.day === day && x.kind === kind)) continue;
        c.measurements.push({ id: nextId(c), day, kind, value: num(raw.value) });
      }
      for (const raw of (Array.isArray(body.focusSessions) ? body.focusSessions : []) as Json[]) {
        c.focus.push({ id: nextId(c), mode: str(raw.mode, "pomodoro"), seconds: Math.max(0, num(raw.seconds)), createdAt: str(raw.createdAt, new Date().toISOString()) });
      }
      await save();
      return json({ ok: true });
    }
    if (path === "/api/reset" && method === "POST") {
      await wipeData(c);
      await save();
      return json({ ok: true });
    }

    // ── push (needs a server) → harmless no-ops offline ──
    if (path === "/api/push") return method === "GET" ? json({ publicKey: null, subscribed: 0 }) : json({ ok: true });
    if (path === "/api/push/test") return json({ sent: 0, total: 0 });

    // ── admin: passes created on this device ──
    if (path.startsWith("/api/admin/passes")) {
      if (!license.isAdmin) return bad("Admins only.", 403);
      if (path === "/api/admin/passes" && method === "GET") {
        const rows = c.passes.map((p) => ({
          id: p.id,
          username: p.username,
          plan: planOf(p.plan).id,
          planLabel: planOf(p.plan).label,
          isAdmin: false,
          disabled: p.disabled,
          status: p.disabled ? "revoked" : "unused",
          activatedAt: null,
          expiresAt: null,
          lastLoginAt: null,
        }));
        const self = { id: 0, username: license.id, plan: "monarch", planLabel: PLANS.monarch.label, isAdmin: true, disabled: false, status: "active", activatedAt: license.activatedAt, expiresAt: null, lastLoginAt: null };
        return json({ passes: [self, ...rows.reverse()] });
      }
      if (path === "/api/admin/passes" && method === "POST") {
        const id = canonicalId(str(body.id));
        if (!id) return bad("Invalid ID.");
        if (!c.passes.some((p) => p.username === id)) {
          const plan = id[0] === "T" ? "trial" : id[0] === "H" ? "hunter" : "monarch";
          c.passes.push({ id: nextId(c), username: id, plan, createdAt: new Date().toISOString(), disabled: false });
          await save();
        }
        return json({ ok: true, id }, 201);
      }
      if ((m = path.match(/^\/api\/admin\/passes\/(\d+)$/))) {
        const pass = c.passes.find((p) => p.id === Number(m![1]));
        if (!pass) return bad("Unknown pass.", 404);
        if (method === "DELETE") {
          c.passes = c.passes.filter((p) => p !== pass);
          await save();
          return json({ ok: true });
        }
        if (method === "PATCH" && (body.action === "revoke" || body.action === "restore")) {
          pass.disabled = body.action === "revoke";
          await save();
          return json({ ok: true });
        }
      }
    }

    return bad("Not found.", 404);
  }

  return {
    async handle(method: string, url: string, bodyText: string | null): Promise<Response> {
      try {
        const parsed = new URL(url, "http://local");
        let body: Json = {};
        if (bodyText) {
          try {
            body = JSON.parse(bodyText) as Json;
          } catch {
            body = {};
          }
        }
        return await route(method.toUpperCase(), parsed.pathname, parsed.searchParams, body);
      } catch (error) {
        console.error("[local-api]", error);
        return bad("Something went wrong on this device.", 500);
      }
    },
  };
}

// ── Storage: IndexedDB (falls back to localStorage) ───────────────────

function idbKV(): KV {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const open = () =>
    (dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("habits-offline", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("kv");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  const run = async <T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest): Promise<T> => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction("kv", mode);
      const request = op(tx.objectStore("kv"));
      tx.oncomplete = () => resolve(request.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };
  return {
    get: <T>(key: string) => run<T | undefined>("readonly", (s) => s.get(key)),
    set: (key, value) => run<unknown>("readwrite", (s) => s.put(value, key)).then(() => undefined),
    del: (key) => run<unknown>("readwrite", (s) => s.delete(key)).then(() => undefined),
  };
}

function localStorageKV(): KV {
  return {
    get: async <T>(key: string) => {
      const raw = localStorage.getItem(`habits-kv:${key}`);
      return raw ? (JSON.parse(raw) as T) : undefined;
    },
    set: async (key, value) => localStorage.setItem(`habits-kv:${key}`, JSON.stringify(value)),
    del: async (key) => localStorage.removeItem(`habits-kv:${key}`),
  };
}

let active: ReturnType<typeof createLocalApi> | null = null;
let patched = false;

/** Route every /api/* request of this page to the on-device backend. */
export function installLocalApi(license: LocalLicense) {
  const kv = typeof indexedDB !== "undefined" ? idbKV() : localStorageKV();
  active = createLocalApi(kv, license);
  if (patched || typeof window === "undefined") return;
  patched = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const path = url.startsWith(window.location.origin) ? url.slice(window.location.origin.length) : url;
    if (active && path.startsWith("/api/")) {
      const method = init?.method ?? (input instanceof Request ? input.method : "GET");
      const body = typeof init?.body === "string" ? init.body : null;
      return active.handle(method, path, body);
    }
    return original(input, init);
  };
}
