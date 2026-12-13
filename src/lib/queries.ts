import { and, asc, desc, eq, gte, isNotNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { appMeta, focusSessions, habitLogs, habits, measurements, notes, penalties, prefs } from "@/db/schema";
import { addDays } from "@/lib/dates";
import { pickPenalty } from "@/lib/penalties";
import type { AppState, Habit, HabitDraft, Penalty } from "@/lib/types";

// Every function is scoped to one account (userId) — users never see each
// other's habits, notes, metrics, focus history or penalties.

export const LOG_WINDOW_DAYS = 180;

// ── Habits & logs ───────────────────────────────────────────────────────

export async function getState(userId: number, day: string): Promise<AppState> {
  const habitRows = await db
    .select()
    .from(habits)
    .where(and(eq(habits.userId, userId), eq(habits.archived, false)))
    .orderBy(asc(habits.sortOrder), asc(habits.id));

  const from = addDays(day, -LOG_WINDOW_DAYS);
  const logRows = await db
    .select({ habitId: habitLogs.habitId, day: habitLogs.day, count: habitLogs.count })
    .from(habitLogs)
    .where(and(eq(habitLogs.userId, userId), gte(habitLogs.day, from)));

  const logsByHabit = new Map<number, Record<string, number>>();
  for (const log of logRows) {
    const bucket = logsByHabit.get(log.habitId) ?? {};
    bucket[log.day.slice(0, 10)] = log.count;
    logsByHabit.set(log.habitId, bucket);
  }

  const mapped: Habit[] = habitRows.map((habit) => ({
    id: habit.id,
    name: habit.name,
    emoji: habit.emoji,
    color: habit.color,
    attr: habit.attr,
    goal: habit.goal,
    sortOrder: habit.sortOrder,
    archived: habit.archived,
    logs: logsByHabit.get(habit.id) ?? {},
  }));

  await ensurePenalties(userId, day);
  const penaltyRows = await getPenalties(userId, addDays(day, -13));

  return { habits: mapped, today: day, penalties: penaltyRows };
}

export async function createHabit(userId: number, draft: HabitDraft): Promise<Habit> {
  const [{ maxOrder }] = await db
    .select({ maxOrder: sql<number>`coalesce(max(${habits.sortOrder}), -1)` })
    .from(habits)
    .where(eq(habits.userId, userId));

  const [created] = await db
    .insert(habits)
    .values({
      userId,
      name: draft.name,
      emoji: draft.emoji,
      color: draft.color,
      attr: draft.attr ?? "core",
      goal: draft.goal,
      sortOrder: Number(maxOrder) + 1,
    })
    .returning();

  return {
    id: created.id,
    name: created.name,
    emoji: created.emoji,
    color: created.color,
    attr: created.attr,
    goal: created.goal,
    sortOrder: created.sortOrder,
    archived: created.archived,
    logs: {},
  };
}

export async function updateHabit(
  userId: number,
  id: number,
  patch: Partial<HabitDraft> & { archived?: boolean },
): Promise<boolean> {
  const values: Record<string, unknown> = {};
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.emoji !== undefined) values.emoji = patch.emoji;
  if (patch.color !== undefined) values.color = patch.color;
  if (patch.attr !== undefined) values.attr = patch.attr;
  if (patch.goal !== undefined) values.goal = patch.goal;
  if (patch.archived !== undefined) values.archived = patch.archived;
  if (Object.keys(values).length === 0) return false;

  const updated = await db
    .update(habits)
    .set(values)
    .where(and(eq(habits.id, id), eq(habits.userId, userId)))
    .returning({ id: habits.id });
  return updated.length > 0;
}

export async function deleteHabit(userId: number, id: number): Promise<boolean> {
  const removed = await db
    .delete(habits)
    .where(and(eq(habits.id, id), eq(habits.userId, userId)))
    .returning({ id: habits.id });
  return removed.length > 0;
}

export async function toggleHabitLog(
  userId: number,
  id: number,
  day: string,
): Promise<{ count: number; goal: number } | null> {
  const [habit] = await db
    .select({ id: habits.id, goal: habits.goal })
    .from(habits)
    .where(and(eq(habits.id, id), eq(habits.userId, userId)))
    .limit(1);
  if (!habit) return null;

  const [existing] = await db
    .select({ id: habitLogs.id, count: habitLogs.count })
    .from(habitLogs)
    .where(and(eq(habitLogs.habitId, id), eq(habitLogs.day, day)))
    .limit(1);

  const goal = Math.max(1, habit.goal);
  const current = existing?.count ?? 0;

  if (current >= goal) {
    await db.delete(habitLogs).where(and(eq(habitLogs.habitId, id), eq(habitLogs.day, day)));
    return { count: 0, goal };
  }

  const next = current + 1;
  if (existing) {
    await db.update(habitLogs).set({ count: next }).where(eq(habitLogs.id, existing.id));
  } else {
    await db
      .insert(habitLogs)
      .values({ userId, habitId: id, day, count: next })
      .onConflictDoUpdate({ target: [habitLogs.habitId, habitLogs.day], set: { count: next } });
  }
  return { count: next, goal };
}

// ── Focus ───────────────────────────────────────────────────────────────

export async function getFocusSessions(userId: number, limit = 200) {
  return db
    .select({
      id: focusSessions.id,
      mode: focusSessions.mode,
      seconds: focusSessions.seconds,
      createdAt: focusSessions.createdAt,
    })
    .from(focusSessions)
    .where(eq(focusSessions.userId, userId))
    .orderBy(desc(focusSessions.id))
    .limit(limit);
}

export async function logFocusSession(userId: number, mode: string, seconds: number) {
  const [row] = await db.insert(focusSessions).values({ userId, mode, seconds }).returning({ id: focusSessions.id });
  return row;
}

// ── Notebook ────────────────────────────────────────────────────────────

type NoteRow = typeof notes.$inferSelect;

function noteDto(row: NoteRow, includeImage: boolean) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    image: includeImage ? row.image : null,
    thumb: row.thumb,
    hasImage: row.image !== null,
    pinned: row.pinned,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** List view: never ships full photos, only small thumbnails. */
export async function getNotes(userId: number) {
  const rows = await db
    .select({
      id: notes.id,
      title: notes.title,
      body: notes.body,
      thumb: notes.thumb,
      hasImage: sql<boolean>`${notes.image} is not null`,
      pinned: notes.pinned,
      createdAt: notes.createdAt,
      updatedAt: notes.updatedAt,
    })
    .from(notes)
    .where(eq(notes.userId, userId))
    .orderBy(desc(notes.pinned), desc(notes.updatedAt));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    image: null,
    thumb: row.thumb,
    hasImage: Boolean(row.hasImage),
    pinned: row.pinned,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getNote(userId: number, id: number) {
  const [row] = await db
    .select()
    .from(notes)
    .where(and(eq(notes.id, id), eq(notes.userId, userId)))
    .limit(1);
  return row ? noteDto(row, true) : null;
}

export async function createNote(
  userId: number,
  input: { title: string; body: string; image: string | null; thumb: string | null },
) {
  const [row] = await db
    .insert(notes)
    .values({ userId, title: input.title, body: input.body, image: input.image, thumb: input.image ? input.thumb : null })
    .returning();
  return noteDto(row, false);
}

export async function updateNote(
  userId: number,
  id: number,
  patch: { title?: string; body?: string; image?: string | null; thumb?: string | null; pinned?: boolean },
) {
  const values: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.title !== undefined) values.title = patch.title;
  if (patch.body !== undefined) values.body = patch.body;
  if (patch.image !== undefined) {
    values.image = patch.image;
    if (patch.image === null) values.thumb = null;
  }
  if (patch.thumb !== undefined && patch.image !== null) values.thumb = patch.thumb;
  if (patch.pinned !== undefined) values.pinned = patch.pinned;
  const [row] = await db
    .update(notes)
    .set(values)
    .where(and(eq(notes.id, id), eq(notes.userId, userId)))
    .returning();
  return row ? noteDto(row, false) : null;
}

export async function deleteNote(userId: number, id: number) {
  const removed = await db
    .delete(notes)
    .where(and(eq(notes.id, id), eq(notes.userId, userId)))
    .returning({ id: notes.id });
  return removed.length > 0;
}

// ── Measurements ────────────────────────────────────────────────────────

export async function getMeasurements(userId: number, limit = 400) {
  const rows = await db
    .select({ id: measurements.id, day: measurements.day, kind: measurements.kind, value: measurements.value })
    .from(measurements)
    .where(eq(measurements.userId, userId))
    .orderBy(desc(measurements.day), desc(measurements.id))
    .limit(limit);
  return rows.map((row) => ({ ...row, day: row.day.slice(0, 10) }));
}

export async function logMeasurement(userId: number, day: string, kind: string, value: number) {
  const [row] = await db
    .insert(measurements)
    .values({ userId, day, kind, value })
    .onConflictDoUpdate({ target: [measurements.userId, measurements.day, measurements.kind], set: { value } })
    .returning({ id: measurements.id, day: measurements.day, kind: measurements.kind, value: measurements.value });
  return { ...row, day: row.day.slice(0, 10) };
}

// ── Preferences (one row per account: prefs.id = users.id) ─────────────

export async function getPrefs(userId: number) {
  const [row] = await db.select().from(prefs).where(eq(prefs.id, userId)).limit(1);
  if (row) return row;
  const [created] = await db.insert(prefs).values({ id: userId }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await db.select().from(prefs).where(eq(prefs.id, userId)).limit(1);
  return again;
}

export type PrefsPatch = Partial<
  Pick<
    typeof prefs.$inferInsert,
    | "mode"
    | "accent"
    | "username"
    | "notifyEnabled"
    | "hapticsEnabled"
    | "tz"
    | "alarmEnabled"
    | "alarmTime"
    | "alarmRepeat"
    | "alarmMission"
    | "alarmLevel"
    | "alarmLastFired"
  >
>;

export async function updatePrefs(userId: number, patch: PrefsPatch) {
  const values = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  await getPrefs(userId); // make sure the row exists
  if (Object.keys(values).length === 0) return getPrefs(userId);
  const [row] = await db.update(prefs).set(values).where(eq(prefs.id, userId)).returning();
  return row ?? getPrefs(userId);
}

// ── Backup / restore ────────────────────────────────────────────────────

export async function backupAll(userId: number) {
  const [habitRows, logRows, noteRows, measureRows, focusRows, prefRow] = await Promise.all([
    db.select().from(habits).where(eq(habits.userId, userId)).orderBy(asc(habits.id)),
    db.select().from(habitLogs).where(eq(habitLogs.userId, userId)).orderBy(asc(habitLogs.id)),
    db.select().from(notes).where(eq(notes.userId, userId)).orderBy(asc(notes.id)),
    db.select().from(measurements).where(eq(measurements.userId, userId)).orderBy(asc(measurements.id)),
    db.select().from(focusSessions).where(eq(focusSessions.userId, userId)).orderBy(asc(focusSessions.id)),
    getPrefs(userId),
  ]);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    habits: habitRows,
    habitLogs: logRows,
    notes: noteRows,
    measurements: measureRows,
    focusSessions: focusRows,
    prefs: { mode: prefRow.mode, accent: prefRow.accent },
  };
}

type Row = Record<string, unknown>;
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const when = (v: unknown) => {
  const d = typeof v === "string" || typeof v === "number" ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : new Date();
};

/** Replace this account's data with a backup (ids are remapped). */
export async function restoreAll(
  userId: number,
  data: { habits?: Row[]; habitLogs?: Row[]; notes?: Row[]; measurements?: Row[]; focusSessions?: Row[] },
) {
  await db.transaction(async (tx) => {
    await tx.delete(habitLogs).where(eq(habitLogs.userId, userId));
    await tx.delete(penalties).where(eq(penalties.userId, userId));
    await tx.delete(habits).where(eq(habits.userId, userId));
    await tx.delete(notes).where(eq(notes.userId, userId));
    await tx.delete(measurements).where(eq(measurements.userId, userId));
    await tx.delete(focusSessions).where(eq(focusSessions.userId, userId));

    const idMap = new Map<number, number>();
    for (const h of data.habits ?? []) {
      const [row] = await tx
        .insert(habits)
        .values({
          userId,
          name: str(h.name, "Habit").slice(0, 60),
          emoji: str(h.emoji, "✨").slice(0, 8),
          color: str(h.color, "lime"),
          attr: str(h.attr, "core"),
          goal: Math.min(12, Math.max(1, num(h.goal, 1))),
          sortOrder: num(h.sortOrder, 0),
          archived: Boolean(h.archived),
          createdAt: when(h.createdAt),
        })
        .returning({ id: habits.id });
      idMap.set(num(h.id, -1), row.id);
    }

    const logs = (data.habitLogs ?? [])
      .map((l) => ({ habitId: idMap.get(num(l.habitId, -1)), day: str(l.day).slice(0, 10), count: num(l.count, 1) }))
      .filter((l): l is { habitId: number; day: string; count: number } => Boolean(l.habitId) && /^\d{4}-\d{2}-\d{2}$/.test(l.day));
    for (let i = 0; i < logs.length; i += 400) {
      await tx
        .insert(habitLogs)
        .values(logs.slice(i, i + 400).map((l) => ({ ...l, userId })))
        .onConflictDoNothing();
    }

    for (const n of data.notes ?? []) {
      const image = typeof n.image === "string" && n.image.startsWith("data:image/") ? n.image : null;
      const thumb = typeof n.thumb === "string" && n.thumb.startsWith("data:image/") ? n.thumb : null;
      await tx.insert(notes).values({
        userId,
        title: str(n.title, "Untitled page").slice(0, 80),
        body: str(n.body).slice(0, 6000),
        image,
        thumb: image ? thumb : null,
        pinned: Boolean(n.pinned),
        createdAt: when(n.createdAt),
        updatedAt: when(n.updatedAt),
      });
    }

    const metrics = (data.measurements ?? [])
      .map((m) => ({ userId, day: str(m.day).slice(0, 10), kind: str(m.kind), value: num(m.value) }))
      .filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(m.day) && m.kind);
    if (metrics.length) await tx.insert(measurements).values(metrics).onConflictDoNothing();

    const focus = (data.focusSessions ?? []).map((f) => ({
      userId,
      mode: str(f.mode, "pomodoro"),
      seconds: Math.max(0, num(f.seconds)),
      createdAt: when(f.createdAt),
    }));
    if (focus.length) await tx.insert(focusSessions).values(focus);
  });
}

/** Wipe this account's data (habits, logs, notes, metrics, focus) but keep preferences. */
export async function resetAllData(userId: number) {
  await db.transaction(async (tx) => {
    await tx.delete(habitLogs).where(eq(habitLogs.userId, userId));
    await tx.delete(penalties).where(eq(penalties.userId, userId));
    await tx.delete(habits).where(eq(habits.userId, userId));
    await tx.delete(notes).where(eq(notes.userId, userId));
    await tx.delete(measurements).where(eq(measurements.userId, userId));
    await tx.delete(focusSessions).where(eq(focusSessions.userId, userId));
  });
}

// ── Penalties ───────────────────────────────────────────────────────────

function dayKeyIn(tz: string, date: Date): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** Habits missed yesterday become penalty quests today (once per day per account). */
export async function ensurePenalties(userId: number, today: string) {
  const markerKey = `penalties:generated:${userId}`;
  if ((await getMeta(markerKey)) === today) return;

  const yesterday = addDays(today, -1);
  const { tz } = await getPrefs(userId);
  const active = await db
    .select({ id: habits.id, name: habits.name, goal: habits.goal, attr: habits.attr, createdAt: habits.createdAt })
    .from(habits)
    .where(and(eq(habits.userId, userId), eq(habits.archived, false)));

  // Grace period: a habit must exist since before yesterday to be penalised.
  const eligible = active.filter((h) => dayKeyIn(tz, h.createdAt) < yesterday);
  if (eligible.length > 0) {
    const logs = await db
      .select({ habitId: habitLogs.habitId, count: habitLogs.count })
      .from(habitLogs)
      .where(and(eq(habitLogs.userId, userId), eq(habitLogs.day, yesterday)));
    const done = new Map(logs.map((l) => [l.habitId, l.count]));
    const missed = eligible.filter((h) => (done.get(h.id) ?? 0) < Math.max(1, h.goal));
    if (missed.length > 0) {
      await db
        .insert(penalties)
        .values(
          missed.map((h) => ({ userId, day: today, habitId: h.id, habitName: h.name, task: pickPenalty(h.attr, h.id, today) })),
        )
        .onConflictDoNothing();
    }
  }
  await setMeta(markerKey, today);
}

export async function getPenalties(userId: number, fromDay: string): Promise<Penalty[]> {
  const rows = await db
    .select()
    .from(penalties)
    .where(and(eq(penalties.userId, userId), gte(penalties.day, fromDay)))
    .orderBy(desc(penalties.day), asc(penalties.id));
  return rows.map((r) => ({
    id: r.id,
    day: r.day.slice(0, 10),
    habitId: r.habitId,
    habitName: r.habitName,
    task: r.task,
    done: r.done,
  }));
}

export async function setPenaltyDone(userId: number, id: number, done: boolean): Promise<Penalty | null> {
  const [r] = await db
    .update(penalties)
    .set({ done })
    .where(and(eq(penalties.id, id), eq(penalties.userId, userId)))
    .returning();
  return r ? { id: r.id, day: r.day.slice(0, 10), habitId: r.habitId, habitName: r.habitName, task: r.task, done: r.done } : null;
}

/** Names of this account's habits not yet completed on `day`. */
export async function getPendingHabitNames(userId: number, day: string): Promise<string[]> {
  const active = await db
    .select({ id: habits.id, name: habits.name, goal: habits.goal })
    .from(habits)
    .where(and(eq(habits.userId, userId), eq(habits.archived, false)))
    .orderBy(asc(habits.sortOrder), asc(habits.id));
  if (active.length === 0) return [];
  const logs = await db
    .select({ habitId: habitLogs.habitId, count: habitLogs.count })
    .from(habitLogs)
    .where(and(eq(habitLogs.userId, userId), eq(habitLogs.day, day)));
  const done = new Map(logs.map((l) => [l.habitId, l.count]));
  return active.filter((h) => (done.get(h.id) ?? 0) < Math.max(1, h.goal)).map((h) => h.name);
}

// ── Small key/value store (scheduler state, VAPID keys) ────────────────

export async function getMeta(key: string): Promise<string | null> {
  const [row] = await db.select({ value: appMeta.value }).from(appMeta).where(eq(appMeta.key, key)).limit(1);
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string) {
  await db.insert(appMeta).values({ key, value }).onConflictDoUpdate({ target: appMeta.key, set: { value } });
}

/** Distinct accounts that have at least one push-enabled device. */
export async function prefsUserIds(): Promise<number[]> {
  const rows = await db.select({ id: prefs.id }).from(prefs).where(isNotNull(prefs.id));
  return rows.map((r) => r.id);
}
