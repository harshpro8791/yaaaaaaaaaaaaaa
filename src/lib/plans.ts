// ID-pass plans (shared by server + client).

export type PlanId = "trial" | "hunter" | "monarch";

export type Plan = {
  id: PlanId;
  label: string;
  short: string;
  icon: string;
  days: number | null; // null = lifetime
  color: string;
  blurb: string;
};

export const PLANS: Record<PlanId, Plan> = {
  trial: { id: "trial", label: "Day Trial", short: "1 day", icon: "🌱", days: 1, color: "#7fe3a1", blurb: "24 hours of full access" },
  hunter: { id: "hunter", label: "Hunter Pass", short: "30 days", icon: "🗡", days: 30, color: "#f5b94d", blurb: "30 days of full access" },
  monarch: { id: "monarch", label: "Monarch Pass", short: "Lifetime", icon: "👑", days: null, color: "#ffd23f", blurb: "Never expires" },
};

export const PLAN_ORDER: PlanId[] = ["trial", "hunter", "monarch"];

export function isPlan(value: unknown): value is PlanId {
  return value === "trial" || value === "hunter" || value === "monarch";
}

export function planOf(value: string): Plan {
  return isPlan(value) ? PLANS[value] : PLANS.trial;
}

/** What the signed-in user sees about their own pass. */
export type Account = {
  username: string;
  plan: PlanId;
  planLabel: string;
  isAdmin: boolean;
  activatedAt: string | null;
  expiresAt: string | null;
};

export function timeLeft(expiresAt: string | null, now = Date.now()): string {
  if (!expiresAt) return "Never expires";
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return "Expired";
  const mins = Math.floor(ms / 60_000);
  const days = Math.floor(mins / 1440);
  if (days >= 2) return `${days} days left`;
  const h = Math.floor(mins / 60);
  return h >= 1 ? `${h}h ${mins % 60}m left` : `${mins}m left`;
}
