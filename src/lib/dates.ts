const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

/** Local (not UTC) YYYY-MM-DD key. */
export function toKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayKey(): string {
  return toKey(new Date());
}

/** Parse a YYYY-MM-DD key into a local Date at midday (DST safe). */
export function parseKey(key: string): Date {
  const [y, m, d] = key.slice(0, 10).split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

export function addDays(key: string, amount: number): string {
  const date = parseKey(key);
  date.setDate(date.getDate() + amount);
  return toKey(date);
}

export function isValidKey(key: string | null | undefined): key is string {
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = parseKey(key);
  return !Number.isNaN(date.getTime()) && toKey(date) === key;
}

export function lastNDays(endKey: string, n: number): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    days.push(addDays(endKey, -i));
  }
  return days;
}

export function weekdayShort(key: string): string {
  return WEEKDAYS_SHORT[parseKey(key).getDay()];
}

export function weekdayNarrow(key: string): string {
  return WEEKDAYS_SHORT[parseKey(key).getDay()].slice(0, 1);
}

export function dayNumber(key: string): number {
  return parseKey(key).getDate();
}

export function weekdayLong(key: string): string {
  return WEEKDAYS[parseKey(key).getDay()];
}

export function monthShort(key: string): string {
  return MONTHS[parseKey(key).getMonth()].slice(0, 3);
}

export function formatLong(key: string): string {
  const date = parseKey(key);
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function formatShort(key: string): string {
  const date = parseKey(key);
  return `${WEEKDAYS_SHORT[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)}`;
}

export type DayPart = "morning" | "afternoon" | "evening" | "night";

export function dayPart(now = new Date()): DayPart {
  const hour = now.getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  if (hour < 21) return "evening";
  return "night";
}

export function greeting(part: DayPart): string {
  switch (part) {
    case "morning":
      return "Shubho sokal";
    case "afternoon":
      return "Good afternoon";
    case "evening":
      return "Good evening";
    default:
      return "Shubho ratri";
  }
}

export function relativeDayLabel(key: string, today: string): string {
  if (key === today) return "Today";
  if (key === addDays(today, -1)) return "Yesterday";
  if (key === addDays(today, 1)) return "Tomorrow";
  return formatLong(key);
}
