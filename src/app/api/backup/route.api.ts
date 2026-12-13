import { getSessionUser, unauthorized } from "@/lib/auth";
import { backupAll, restoreAll } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const data = await backupAll(user.id);
    return Response.json(data, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="habits-backup-${Date.now()}.json"`,
      },
    });
  } catch (error) {
    console.error("GET /api/backup failed", error);
    return Response.json({ error: "Could not export backup." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (!body || typeof body !== "object" || !Array.isArray(body.habits)) {
      return Response.json({ error: "That file is not a valid backup." }, { status: 400 });
    }
    await restoreAll(user.id, {
      habits: body.habits as never[],
      habitLogs: (body.habitLogs as never[]) ?? [],
      notes: (body.notes as never[]) ?? [],
      measurements: (body.measurements as never[]) ?? [],
      focusSessions: (body.focusSessions as never[]) ?? [],
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("POST /api/backup failed", error);
    return Response.json({ error: "Could not restore that backup." }, { status: 500 });
  }
}
