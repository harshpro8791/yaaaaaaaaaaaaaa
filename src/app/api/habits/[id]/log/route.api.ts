import { getSessionUser, unauthorized } from "@/lib/auth";
import { isValidKey } from "@/lib/dates";
import { toggleHabitLog } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const habitId = Number(id);
  if (!Number.isInteger(habitId)) {
    return Response.json({ error: "Unknown habit." }, { status: 400 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const day = body.day;
    if (typeof day !== "string" || !isValidKey(day)) {
      return Response.json({ error: "A valid day is required." }, { status: 400 });
    }

    const result = await toggleHabitLog(user.id, habitId, day);
    if (!result) return Response.json({ error: "Habit not found." }, { status: 404 });

    return Response.json(result);
  } catch (error) {
    console.error("POST /api/habits/[id]/log failed", error);
    return Response.json({ error: "Could not save your check-in." }, { status: 500 });
  }
}
