// Penalty quests: every habit missed yesterday becomes an extra task today,
// picked from a pool that matches the habit's attribute.

const POOL: Record<string, string[]> = {
  physical: ["30 push-ups", "50 squats", "2-minute plank", "100 jumping jacks", "15-minute brisk walk", "40 lunges"],
  psyche: [
    "10-minute silent meditation",
    "No social media for 3 hours",
    "Write 5 things you're grateful for",
    "Phone in another room for 1 hour",
  ],
  intel: [
    "Read 15 extra pages",
    "Learn 10 new words",
    "Watch one lecture and write a summary",
    "Solve 5 brain puzzles",
  ],
  craft: [
    "45-minute deep work session",
    "Finish one task you've been avoiding",
    "Practise your skill for 30 minutes",
  ],
  spiritual: [
    "20-minute walk without your phone",
    "Write a one-page journal entry",
    "Spend 15 minutes in silence outdoors",
  ],
  core: ["Cold shower", "Clean your room completely", "No sugar today", "Make your bed + tidy your desk"],
};

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Deterministic pick so the same miss always maps to the same penalty. */
export function pickPenalty(attr: string, habitId: number, day: string): string {
  const list = POOL[attr] ?? POOL.core;
  return list[hash(`${habitId}:${day}`) % list.length];
}

export const PENALTY_XP_REWARD = 5;
export const PENALTY_XP_COST = 20;
