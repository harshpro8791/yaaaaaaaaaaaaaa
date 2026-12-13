import { getSessionUser, unauthorized } from "@/lib/auth";
import { HABIT_COLORS } from "@/lib/habit-utils";
import { deleteHabit, updateHabit } from "@/lib/queries";
import { isAttr } from "@/lib/xp";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const habitId = Number(id);
  if (!Number.isInteger(habitId)) {
    return Response.json({ error: "Unknown habit." }, { status: 400 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const patch: {
      name?: string;
      emoji?: string;
      color?: string;
      attr?: string;
      goal?: number;
      archived?: boolean;
    } = {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string") {
        return Response.json({ error: "Invalid habit name." }, { status: 400 });
      }
      const name = body.name.trim().replace(/\s+/g, " ");
      if (!name || name.length > 60) {
        return Response.json({ error: "Habit name must be 1-60 characters." }, { status: 400 });
      }
      patch.name = name;
    }

    if (body.emoji !== undefined) {
      if (typeof body.emoji !== "string" || body.emoji.length > 8) {
        return Response.json({ error: "Invalid icon." }, { status: 400 });
      }
      patch.emoji = body.emoji;
    }

    if (body.color !== undefined) {
      if (typeof body.color !== "string" || !HABIT_COLORS.some((c) => c.id === body.color)) {
        return Response.json({ error: "Invalid colour." }, { status: 400 });
      }
      patch.color = body.color;
    }

    if (body.attr !== undefined) {
      if (typeof body.attr !== "string" || !isAttr(body.attr)) {
        return Response.json({ error: "Invalid attribute." }, { status: 400 });
      }
      patch.attr = body.attr;
    }

    if (body.goal !== undefined) {
      const goal = Number(body.goal);
      if (!Number.isFinite(goal)) {
        return Response.json({ error: "Invalid goal." }, { status: 400 });
      }
      patch.goal = Math.min(12, Math.max(1, Math.round(goal)));
    }

    if (body.archived !== undefined) {
      patch.archived = Boolean(body.archived);
    }

    const ok = await updateHabit(user.id, habitId, patch);
    if (!ok) return Response.json({ error: "Habit not found." }, { status: 404 });

    return Response.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/habits/[id] failed", error);
    return Response.json({ error: "Could not update that habit." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const habitId = Number(id);
  if (!Number.isInteger(habitId)) {
    return Response.json({ error: "Unknown habit." }, { status: 400 });
  }

  try {
    const ok = await deleteHabit(user.id, habitId);
    if (!ok) return Response.json({ error: "Habit not found." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/habits/[id] failed", error);
    return Response.json({ error: "Could not delete that habit." }, { status: 500 });
  }
}
