import { CORE_MENTORS, type Mentor } from "@/lib/quotes-core";
import { ROSTER } from "@/lib/quotes-roster";

export type { Mentor };

/** The full cast: 4 illustrated flagship mentors + 48 procedural mentors. */
export const MENTORS: Mentor[] = [...CORE_MENTORS, ...ROSTER];

/** Derive a dark two-stop banner gradient from a character's accent colour. */
export function bannerFor(accent: string): [string, string] {
  const hex = accent.replace("#", "");
  const r = parseInt(hex.slice(0, 2), 16) || 80;
  const g = parseInt(hex.slice(2, 4), 16) || 80;
  const b = parseInt(hex.slice(4, 6), 16) || 80;
  const mix = (channel: number, factor: number) =>
    Math.max(0, Math.min(255, Math.round(channel * factor + 6)))
      .toString(16)
      .padStart(2, "0");
  return [
    `#${mix(r, 0.3)}${mix(g, 0.3)}${mix(b, 0.3)}`,
    `#${mix(r, 0.1)}${mix(g, 0.1)}${mix(b, 0.1)}`,
  ];
}

/** Pick a random mentor + a random quote from their pool. */
export function randomMentorQuote(): { mentor: Mentor; quote: string } {
  const mentor = MENTORS[Math.floor(Math.random() * MENTORS.length)];
  const quote = mentor.quotes[Math.floor(Math.random() * mentor.quotes.length)];
  return { mentor, quote };
}
