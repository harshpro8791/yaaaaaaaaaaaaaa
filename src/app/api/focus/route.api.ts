import { getSessionUser, unauthorized } from "@/lib/auth";
import { getFocusSessions, logFocusSession } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const sessions = await getFocusSessions(user.id, 200);
    return Response.json(
      {
        sessions: sessions.map((s) => ({
          id: s.id,
          mode: s.mode,
          seconds: s.seconds,
          createdAt: s.createdAt.toISOString(),
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("GET /api/focus failed", error);
    return Response.json({ error: "Could not load focus sessions." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const body = (await request.json()) as { mode?: unknown; seconds?: unknown };
    const mode =
      body.mode === "free" || body.mode === "pomodoro" ? body.mode : null;
    const seconds = Math.round(Number(body.seconds));

    if (!mode || !Number.isFinite(seconds) || seconds < 5 || seconds > 12 * 3600) {
      return Response.json({ error: "Invalid focus session." }, { status: 400 });
    }

    const row = await logFocusSession(user.id, mode, seconds);
    return Response.json({ ok: true, id: row.id }, { status: 201 });
  } catch (error) {
    console.error("POST /api/focus failed", error);
    return Response.json({ error: "Could not save focus session." }, { status: 500 });
  }
}
