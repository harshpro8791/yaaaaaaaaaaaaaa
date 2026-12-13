import { getSessionUser, unauthorized } from "@/lib/auth";
import { isValidKey, todayKey } from "@/lib/dates";
import { getState } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const url = new URL(request.url);
  const requested = url.searchParams.get("day");
  const day = isValidKey(requested) ? requested : todayKey();

  try {
    const state = await getState(user.id, day);
    return Response.json(state, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/state failed", error);
    return Response.json({ error: "Could not load your habits." }, { status: 500 });
  }
}
