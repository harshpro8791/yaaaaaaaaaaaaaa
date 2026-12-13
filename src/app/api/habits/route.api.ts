import { getSessionUser, unauthorized } from "@/lib/auth";
import { HABIT_COLORS } from "@/lib/habit-utils";
import { createHabit } from "@/lib/queries";
import { isAttr } from "@/lib/xp";

export const dynamic = "force-dynamic";

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed.length === 0 || trimmed.length > max) return null;
  return trimmed;
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = cleanText(body.name, 60);
    const emoji = typeof body.emoji === "string" && body.emoji.length <= 8 ? body.emoji : "✨";
    const color =
      typeof body.color === "string" && HABIT_COLORS.some((c) => c.id === body.color)
        ? body.color
        : "lime";
    const attr =
      typeof body.attr === "string" && isAttr(body.attr) ? body.attr : "core";
    const goalRaw = Number(body.goal ?? 1);
    const goal = Number.isFinite(goalRaw) ? Math.min(12, Math.max(1, Math.round(goalRaw))) : 1;

    if (!name) {
      return Response.json({ error: "Give your habit a name (60 characters max)." }, { status: 400 });
    }

    const habit = await createHabit(user.id, { name, emoji, color, goal, attr });
    return Response.json({ habit }, { status: 201 });
  } catch (error) {
    console.error("POST /api/habits failed", error);
    return Response.json({ error: "Could not save that habit." }, { status: 500 });
  }
}
