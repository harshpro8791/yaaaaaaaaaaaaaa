import { parseKey } from "@/lib/dates";
import { bestStreak, isDone, totalCheckIns } from "@/lib/habit-utils";
import { PENALTY_XP_COST, PENALTY_XP_REWARD } from "@/lib/penalties";
import type { Habit, Penalty } from "@/lib/types";

// ── Attributes (the six stats on the radar) ──────────────────────────────

export type AttrId = "physical" | "psyche" | "intel" | "craft" | "spiritual" | "core";

export const ATTRS: Array<{ id: AttrId; label: string; icon: string; hint: string }> = [
  { id: "physical", label: "Physical", icon: "💪", hint: "Body & energy" },
  { id: "psyche", label: "Psyche", icon: "🧘", hint: "Mind & mood" },
  { id: "intel", label: "Intel", icon: "📚", hint: "Learning" },
  { id: "craft", label: "Craft", icon: "🎨", hint: "Skill & work" },
  { id: "spiritual", label: "Spiritual", icon: "🌿", hint: "Soul & calm" },
  { id: "core", label: "Core", icon: "⚡", hint: "Discipline" },
];

export function isAttr(value: string): value is AttrId {
  return ATTRS.some((attr) => attr.id === value);
}

// ── Levels & ranks ───────────────────────────────────────────────────────

export type Rank = { code: string; title: string; color: string; minLevel: number };

export const RANKS: Rank[] = [
  { code: "E", title: "Awakened", color: "#c9b98f", minLevel: 1 },
  { code: "D", title: "Rising", color: "#ffd23f", minLevel: 3 },
  { code: "C", title: "Hunter", color: "#f5b94d", minLevel: 5 },
  { code: "B", title: "Veteran", color: "#ff9a76", minLevel: 7 },
  { code: "A", title: "Elite", color: "#ff8a4c", minLevel: 9 },
  { code: "S", title: "Ascended", color: "#ff5f6d", minLevel: 12 },
  { code: "SS", title: "Sovereign", color: "#ff7a5c", minLevel: 25 },
  { code: "SSS", title: "Calamity", color: "#ffb26b", minLevel: 50 },
  { code: "MAX", title: "Shadow Monarch", color: "#ffe3a8", minLevel: 100 },
];

export function rankFor(level: number): Rank {
  let rank = RANKS[0];
  for (const candidate of RANKS) {
    if (level >= candidate.minLevel) rank = candidate;
  }
  return rank;
}

/** Cumulative XP required to *reach* a level (level 1 starts at 0). */
export function levelThreshold(level: number): number {
  return 110 * (level - 1) * (level - 1);
}

export function levelFromXp(total: number): number {
  let level = 1;
  while (level < 100 && levelThreshold(level + 1) <= total) level += 1;
  return level;
}

// ── XP ───────────────────────────────────────────────────────────────────

export const XP_CHECKIN = 12;
export const XP_PARTIAL = 4;
export const XP_PERFECT_DAY = 30;

export type FocusLog = { seconds: number; createdAt: string; mode?: string };

export type XpSources = {
  checkins: number;
  perfect: number;
  focus: number;
  streaks: number;
};

export type XpData = {
  total: number;
  level: number;
  current: number;
  needed: number;
  pct: number;
  rank: Rank;
  sources: XpSources;
  todayXp: number;
  checkIns: number;
  perfectDays: number;
  focusMinutes: number;
  focusSessions: number;
  bestStreak: number;
};

function dayList(habits: Habit[]): string[] {
  const days = new Set<string>();
  for (const habit of habits) {
    Object.keys(habit.logs).forEach((day) => days.add(day));
  }
  return [...days].sort();
}

export function computeXp(
  habits: Habit[],
  sessions: FocusLog[],
  today: string,
  penalties: Penalty[] = [],
): XpData {
  let checkins = 0;
  let todayXp = 0;

  for (const habit of habits) {
    for (const [day, count] of Object.entries(habit.logs)) {
      const goal = Math.max(1, habit.goal);
      let gain = 0;
      if (count >= goal) gain = XP_CHECKIN;
      else if (count > 0) gain = XP_PARTIAL;
      checkins += gain;
      if (day === today) todayXp += gain;
    }
  }

  const days = dayList(habits);
  const perfectDays = habits.length
    ? days.filter((day) => habits.every((habit) => isDone(habit, day))).length
    : 0;
  const perfectToday =
    habits.length > 0 && habits.every((habit) => isDone(habit, today)) ? XP_PERFECT_DAY : 0;
  if (perfectToday) todayXp += perfectToday;

  const focusSeconds = sessions.reduce((sum, session) => sum + session.seconds, 0);
  const focusMinutes = Math.floor(focusSeconds / 60);
  const focusXp = focusMinutes * 2;
  const todayStamp = parseKey(today).toDateString();
  const focusTodaySeconds = sessions
    .filter((session) => new Date(session.createdAt).toDateString() === todayStamp)
    .reduce((sum, session) => sum + session.seconds, 0);
  todayXp += Math.floor(focusTodaySeconds / 60) * 2;

  const streaks = habits.reduce((sum, habit) => sum + Math.min(bestStreak(habit), 45) * 15, 0);

  const penaltyNet =
    penalties.filter((p) => p.done).length * PENALTY_XP_REWARD -
    penalties.filter((p) => !p.done && p.day < today).length * PENALTY_XP_COST;

  const total = Math.max(0, checkins + perfectDays * XP_PERFECT_DAY + focusXp + streaks + penaltyNet);

  const level = levelFromXp(total);
  const floor = levelThreshold(level);
  const ceiling = levelThreshold(level + 1);
  const current = total - floor;
  const needed = ceiling - floor;

  return {
    total,
    level,
    current,
    needed,
    pct: needed > 0 ? Math.min(100, Math.round((current / needed) * 100)) : 0,
    rank: rankFor(level),
    sources: {
      checkins,
      perfect: perfectDays * XP_PERFECT_DAY,
      focus: focusXp,
      streaks,
    },
    todayXp,
    checkIns: totalCheckInsAll(habits),
    perfectDays,
    focusMinutes,
    focusSessions: sessions.length,
    bestStreak: habits.reduce((max, habit) => Math.max(max, bestStreak(habit)), 0),
  };
}

function totalCheckInsAll(habits: Habit[]): number {
  return habits.reduce((sum, habit) => sum + totalCheckIns(habit), 0);
}

// ── Stat scores (radar) ──────────────────────────────────────────────────

export type StatScores = Record<AttrId, number>;

export function computeStats(habits: Habit[], sessions: FocusLog[]): StatScores {
  const counts: StatScores = {
    physical: 0,
    psyche: 0,
    intel: 0,
    craft: 0,
    spiritual: 0,
    core: 0,
  };

  for (const habit of habits) {
    const attr = isAttr(habit.attr) ? habit.attr : "core";
    for (const count of Object.values(habit.logs)) {
      const goal = Math.max(1, habit.goal);
      if (count >= goal) counts[attr] += 1;
      else if (count > 0) counts[attr] += 0.45;
    }
  }

  const focusMinutes = sessions.reduce((sum, s) => sum + s.seconds, 0) / 60;
  counts.core += focusMinutes / 14;
  counts.intel += focusMinutes / 30;

  const score = (value: number) => Math.round(100 * (1 - Math.exp(-value / 16)));

  return {
    physical: score(counts.physical),
    psyche: score(counts.psyche),
    intel: score(counts.intel),
    craft: score(counts.craft),
    spiritual: score(counts.spiritual),
    core: score(counts.core),
  };
}

// ── Daily quests ─────────────────────────────────────────────────────────

export type Quest = {
  id: string;
  title: string;
  hint: string;
  icon: string;
  reward: number;
  progress: number;
  goal: number;
  unit: string;
  done: boolean;
};

export function computeQuests(habits: Habit[], sessions: FocusLog[], today: string): Quest[] {
  const goalMet = habits.filter((habit) => isDone(habit, today)).length;
  const touched = habits.filter((habit) => (habit.logs[today] ?? 0) > 0).length;
  const todayStamp = parseKey(today).toDateString();
  const focusTodaySec = sessions
    .filter((session) => new Date(session.createdAt).toDateString() === todayStamp)
    .reduce((sum, session) => sum + session.seconds, 0);

  const perfect = habits.length > 0 && goalMet === habits.length;
  const focusMinutes = Math.floor(focusTodaySec / 60);
  const half = habits.length > 0 ? Math.ceil(habits.length / 2) : 0;
  const partials = habits.filter((habit) => (habit.logs[today] ?? 0) > 0).length;

  const sessionsToday = sessions.filter(
    (session) => new Date(session.createdAt).toDateString() === todayStamp,
  ).length;

  // Time-of-day quests are evaluated on the device clock at render time.
  const hour = new Date().getHours();
  const earlyCheck = hour < 10 && touched > 0;
  const nightCheck = hour >= 20 && touched > 0;

  return [
    {
      id: "warmup",
      title: "Warm-up",
      hint: "Check in on any 2 habits",
      icon: "🔥",
      reward: 15,
      progress: touched,
      goal: 2,
      unit: "",
      done: touched >= 2,
    },
    {
      id: "single",
      title: "First Blood",
      hint: "Complete 1 habit",
      icon: "🗡️",
      reward: 10,
      progress: Math.min(goalMet, 1),
      goal: 1,
      unit: "",
      done: goalMet >= 1,
    },
    {
      id: "habitist",
      title: "Habitist",
      hint: "Complete 4 habits today",
      icon: "⚔️",
      reward: 25,
      progress: goalMet,
      goal: 4,
      unit: "",
      done: goalMet >= 4,
    },
    {
      id: "halfway",
      title: "Halfway Hero",
      hint: "Clear half of your habits",
      icon: "🌗",
      reward: 20,
      progress: Math.min(goalMet, Math.max(1, half)),
      goal: Math.max(1, half),
      unit: "",
      done: half > 0 && goalMet >= half,
    },
    {
      id: "perfect",
      title: "Perfect Day",
      hint: "Finish every single habit",
      icon: "👑",
      reward: 40,
      progress: perfect ? 1 : 0,
      goal: 1,
      unit: "",
      done: perfect,
    },
    {
      id: "deepwork",
      title: "Deep Work",
      hint: "Focus for 25 minutes",
      icon: "🧠",
      reward: 30,
      progress: Math.min(focusMinutes, 25),
      goal: 25,
      unit: "m",
      done: focusTodaySec >= 25 * 60,
    },
    {
      id: "sprint",
      title: "Quick Sprint",
      hint: "Focus for 5 minutes",
      icon: "⚡",
      reward: 10,
      progress: Math.min(focusMinutes, 5),
      goal: 5,
      unit: "m",
      done: focusTodaySec >= 5 * 60,
    },
    {
      id: "deep2",
      title: "Double Session",
      hint: "Log 2 focus sessions",
      icon: "🎧",
      reward: 25,
      progress: Math.min(sessionsToday, 2),
      goal: 2,
      unit: "",
      done: sessionsToday >= 2,
    },
    {
      id: "clean",
      title: "Clean Slate",
      hint: "Touch 3 different habits",
      icon: "🧹",
      reward: 15,
      progress: Math.min(partials, 3),
      goal: 3,
      unit: "",
      done: partials >= 3,
    },
    {
      id: "nightowl",
      title: "Night Owl",
      hint: "Check in after 8pm",
      icon: "🌙",
      reward: 15,
      progress: nightCheck ? 1 : 0,
      goal: 1,
      unit: "",
      done: nightCheck,
    },
    {
      id: "earlybird",
      title: "Early Bird",
      hint: "Check in before 10am",
      icon: "🌅",
      reward: 15,
      progress: earlyCheck ? 1 : 0,
      goal: 1,
      unit: "",
      done: earlyCheck,
    },
    {
      id: "nofree",
      title: "No Free Pass",
      hint: "Complete 6 habits in a day",
      icon: "🛡️",
      reward: 35,
      progress: goalMet,
      goal: 6,
      unit: "",
      done: goalMet >= 6,
    },
  ];
}

// ── Titles (achievements) ────────────────────────────────────────────────

export type Achievement = {
  id: string;
  title: string;
  hint: string;
  icon: string;
  unlocked: boolean;
};

export function computeAchievements(xp: XpData, stats: StatScores): Achievement[] {
  return [
    {
      id: "first",
      title: "First Blood",
      hint: "Log your first check-in",
      icon: "🗡️",
      unlocked: xp.checkIns >= 1,
    },
    {
      id: "week",
      title: "On Fire",
      hint: "Reach a 7-day streak",
      icon: "🔥",
      unlocked: xp.bestStreak >= 7,
    },
    {
      id: "month",
      title: "Unbreakable",
      hint: "Reach a 30-day streak",
      icon: "🛡️",
      unlocked: xp.bestStreak >= 30,
    },
    {
      id: "perfect",
      title: "Flawless",
      hint: "Clear a perfect day",
      icon: "👑",
      unlocked: xp.perfectDays >= 1,
    },
    {
      id: "deep",
      title: "Deep Worker",
      hint: "Finish 10 focus sessions",
      icon: "🧠",
      unlocked: xp.focusSessions >= 10,
    },
    {
      id: "scholar",
      title: "Scholar",
      hint: "Raise Intel to 60",
      icon: "📚",
      unlocked: stats.intel >= 60,
    },
    {
      id: "body",
      title: "Iron Body",
      hint: "Raise Physical to 60",
      icon: "💪",
      unlocked: stats.physical >= 60,
    },
    {
      id: "ascend",
      title: "Ascended",
      hint: "Reach level 10",
      icon: "⚡",
      unlocked: xp.level >= 10,
    },
  ];
}
