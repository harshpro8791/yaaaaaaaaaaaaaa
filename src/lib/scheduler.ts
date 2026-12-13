// Background notification scheduler (runs inside the Next.js server process).
// Sends Web Push notifications even when the app is closed:
//  • random mentor quotes ~3-4× a day (09:00–21:00 local time)
//  • 08:00–11:59  penalty quests assigned for today
//  • 20:00–22:59  habits still pending today
//  • alarm time   wake-up alarm (high priority)

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { users } from "@/db/schema";
import { sendPushToUser, usersWithSubscriptions } from "@/lib/push";
import { ensurePenalties, getMeta, getPendingHabitNames, getPenalties, getPrefs, setMeta } from "@/lib/queries";
import { randomMentorQuote } from "@/lib/quotes";

type LocalNow = { dayKey: string; hour: number; minute: number; weekday: number };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function localNow(tz: string): LocalNow {
  const fmt = (zone: string) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
    }).formatToParts(new Date());
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = fmt(tz);
  } catch {
    parts = fmt("UTC");
  }
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    dayKey: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    weekday: WEEKDAYS.indexOf(get("weekday")),
  };
}

function shortList(names: string[]): string {
  if (names.length <= 2) return names.join(" & ");
  return `${names.slice(0, 2).join(", ")} +${names.length - 2} more`;
}

async function tick() {
  for (const userId of await usersWithSubscriptions()) {
    try {
      await tickUser(userId);
    } catch (error) {
      console.error(`[scheduler] user ${userId} failed`, error);
    }
  }
}

async function tickUser(userId: number) {
  const [account] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!account || account.disabled || (account.expiresAt && account.expiresAt.getTime() <= Date.now())) return;
  const sendPushToAll = (payload: Parameters<typeof sendPushToUser>[1]) => sendPushToUser(userId, payload);
  const prefs = await getPrefs(userId);
  const now = localNow(prefs.tz || "UTC");
  const minutesNow = now.hour * 60 + now.minute;

  // ── Alarm (sent whenever the alarm is armed, independent of quote setting)
  if (prefs.alarmEnabled && /^\d{2}:\d{2}$/.test(prefs.alarmTime)) {
    const [h, m] = prefs.alarmTime.split(":").map(Number);
    const diff = minutesNow - (h * 60 + m);
    const weekendBlocked = prefs.alarmRepeat === "weekdays" && (now.weekday === 0 || now.weekday === 6);
    const key = `${now.dayKey}T${prefs.alarmTime}`;
    if (diff >= 0 && diff <= 2 && !weekendBlocked && prefs.alarmLastFired !== key && (await getMeta(`push:alarm:${userId}`)) !== key) {
      await setMeta(`push:alarm:${userId}`, key);
      await sendPushToAll({
        title: "⏰ Wake up, hunter!",
        body: `It's ${prefs.alarmTime}. Open the app and finish your mission to stop the alarm.`,
        tag: "alarm",
        url: "/?alarm=1",
        requireInteraction: true,
      });
    }
  }

  if (!prefs.notifyEnabled) return;

  // ── Morning: penalty quests for today
  if (now.hour >= 8 && now.hour < 12 && (await getMeta(`push:penaltyDay:${userId}`)) !== now.dayKey) {
    await ensurePenalties(userId, now.dayKey);
    const open = (await getPenalties(userId, now.dayKey)).filter((p) => p.day === now.dayKey && !p.done);
    await setMeta(`push:penaltyDay:${userId}`, now.dayKey);
    if (open.length > 0) {
      await sendPushToAll({
        title: `⚠ ${open.length} penalty quest${open.length === 1 ? "" : "s"} assigned`,
        body: `${open[0].task} — for missing "${open[0].habitName}" yesterday.${open.length > 1 ? ` +${open.length - 1} more.` : ""}`,
        tag: "penalty",
        url: "/",
      });
    }
  }

  // ── Evening: habits still pending
  if (now.hour >= 20 && now.hour < 23 && (await getMeta(`push:missedDay:${userId}`)) !== now.dayKey) {
    const pending = await getPendingHabitNames(userId, now.dayKey);
    await setMeta(`push:missedDay:${userId}`, now.dayKey);
    if (pending.length > 0) {
      await sendPushToAll({
        title: `🔥 ${pending.length} habit${pending.length === 1 ? "" : "s"} still pending`,
        body: `${shortList(pending)} — finish before midnight or face a penalty quest tomorrow.`,
        tag: "missed",
        url: "/",
      });
    }
  }

  // ── Random quotes, roughly every 3–4.5 hours during the day
  const nextAt = Number((await getMeta(`push:nextQuoteAt:${userId}`)) ?? 0);
  if (Date.now() >= nextAt && now.hour >= 9 && now.hour < 21) {
    const { mentor, quote } = randomMentorQuote();
    await sendPushToAll({
      title: `${mentor.name} · ${mentor.title}`,
      body: quote,
      icon: mentor.image ?? "/icons/icon-192.png",
      tag: "quote",
      url: "/",
    });
    const gap = (3 + Math.random() * 1.5) * 3600_000;
    await setMeta(`push:nextQuoteAt:${userId}`, String(Date.now() + gap));
  } else if (!nextAt) {
    await setMeta(`push:nextQuoteAt:${userId}`, String(Date.now() + (20 + Math.random() * 40) * 60_000));
  }
}

const globalScheduler = globalThis as typeof globalThis & { __habitsScheduler?: boolean };

export function startScheduler() {
  if (globalScheduler.__habitsScheduler) return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  globalScheduler.__habitsScheduler = true;

  const run = () => {
    tick().catch((error) => console.error("[scheduler] tick failed", error));
  };
  const first = setTimeout(run, 15_000);
  const loop = setInterval(run, 60_000);
  // Never keep the process alive just for the scheduler.
  first.unref?.();
  loop.unref?.();
}
