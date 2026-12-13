import { addDays, lastNDays } from "@/lib/dates";
import type { Habit } from "@/lib/types";

export type HabitColor = {
  id: string;
  label: string;
  hex: string;
  soft: string;
  ink: string;
  /** Dark-mode card background */
  deep: string;
  /** Dark-mode empty dot */
  dim: string;
  /** Dark-mode bright dot */
  glow: string;
};

export const HABIT_COLORS: HabitColor[] = [
  { id: "lime", label: "Lime", hex: "#b9e94f", soft: "#eaf8cd", ink: "#3f5410", deep: "#13200f", dim: "#263a1e", glow: "#4ade5a" },
  { id: "coral", label: "Coral", hex: "#ff8a66", soft: "#ffe4da", ink: "#7a2c15", deep: "#26140d", dim: "#45261a", glow: "#ff8a4c" },
  { id: "sky", label: "Sky", hex: "#6dc2ff", soft: "#dcf0ff", ink: "#12466b", deep: "#0c1e2b", dim: "#1b3647", glow: "#4ccfff" },
  { id: "violet", label: "Violet", hex: "#a691ff", soft: "#e8e2ff", ink: "#3a2a7a", deep: "#17162e", dim: "#2b2a4e", glow: "#b3a4ff" },
  { id: "sun", label: "Sun", hex: "#ffc94d", soft: "#fff0c8", ink: "#6d4c00", deep: "#262008", dim: "#443a16", glow: "#ffd23f" },
  { id: "rose", label: "Rose", hex: "#ff94b5", soft: "#ffe1ea", ink: "#7a1f3d", deep: "#2a101e", dim: "#482035", glow: "#ff6fa0" },
];

export function colorOf(id: string): HabitColor {
  return HABIT_COLORS.find((color) => color.id === id) ?? HABIT_COLORS[0];
}

export const EMOJI_CHOICES = [
  "💧",
  "🌿",
  "📖",
  "🏋️",
  "🧘",
  "🏃",
  "🌙",
  "✍️",
  "🥗",
  "☀️",
  "🧠",
  "🎸",
  "🎨",
  "💊",
  "🦷",
  "🧹",
  "💸",
  "📵",
  "🤸",
  "🚭",
  "🙏",
  "🧊",
  "🐶",
  "✨",
];

export function doneCount(habit: Habit, day: string): number {
  return habit.logs[day] ?? 0;
}

export function isDone(habit: Habit, day: string): boolean {
  return doneCount(habit, day) >= Math.max(1, habit.goal);
}

/** Consecutive goal-hitting days ending today (or yesterday if today is still open). */
export function currentStreak(habit: Habit, today: string): number {
  const goal = Math.max(1, habit.goal);
  let cursor = isDone(habit, today) ? today : addDays(today, -1);
  let streak = 0;
  let guard = 0;
  while ((habit.logs[cursor] ?? 0) >= goal && guard < 730) {
    streak += 1;
    cursor = addDays(cursor, -1);
    guard += 1;
  }
  return streak;
}

export function bestStreak(habit: Habit): number {
  const goal = Math.max(1, habit.goal);
  const doneDays = Object.keys(habit.logs)
    .filter((day) => (habit.logs[day] ?? 0) >= goal)
    .sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of doneDays) {
    if (previous && addDays(previous, 1) === day) {
      run += 1;
    } else {
      run = 1;
    }
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

export function totalCheckIns(habit: Habit): number {
  return Object.keys(habit.logs).filter((day) => isDone(habit, day)).length;
}

export function completionRate(habit: Habit, days: string[]): number {
  if (days.length === 0) return 0;
  const hits = days.filter((day) => isDone(habit, day)).length;
  return Math.round((hits / days.length) * 100);
}

export type DayProgress = {
  day: string;
  done: number;
  total: number;
  pct: number;
};

export function dayProgress(habits: Habit[], day: string): DayProgress {
  const total = habits.length;
  const done = habits.filter((habit) => isDone(habit, day)).length;
  return { day, done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function overallStats(habits: Habit[], today: string) {
  const last30 = lastNDays(today, 30);
  const todayStats = dayProgress(habits, today);
  const possible = habits.length * 30;
  const completed = habits.reduce(
    (sum, habit) => sum + last30.filter((day) => isDone(habit, day)).length,
    0,
  );
  const bestCurrent = habits.reduce((max, habit) => Math.max(max, currentStreak(habit, today)), 0);
  const bestEver = habits.reduce((max, habit) => Math.max(max, bestStreak(habit)), 0);
  const perfectDays = last30.filter((day) => {
    const progress = dayProgress(habits, day);
    return progress.total > 0 && progress.done === progress.total;
  }).length;

  return {
    todayDone: todayStats.done,
    todayTotal: todayStats.total,
    todayPct: todayStats.pct,
    completion30: possible === 0 ? 0 : Math.round((completed / possible) * 100),
    bestCurrent,
    bestEver,
    perfectDays,
    totalCheckIns: habits.reduce((sum, habit) => sum + totalCheckIns(habit), 0),
  };
}

export function nextCount(habit: Habit, day: string): number {
  const current = doneCount(habit, day);
  const goal = Math.max(1, habit.goal);
  if (current >= goal) return 0;
  return current + 1;
}

export function habitSubtitle(habit: Habit, day: string, today: string): string {
  const current = doneCount(habit, day);
  const goal = Math.max(1, habit.goal);
  const streak = currentStreak(habit, today);
  if (goal > 1) {
    return `${current} of ${goal} done${streak > 0 ? ` · 🔥 ${streak} day streak` : ""}`;
  }
  if (current >= goal) return streak > 1 ? `Done · 🔥 ${streak} day streak` : "Done for today";
  return streak > 0 ? `🔥 ${streak} day streak` : "Start your streak today";
}
