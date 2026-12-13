import { getSessionUser, unauthorized } from "@/lib/auth";
import { getPrefs, updatePrefs, type PrefsPatch } from "@/lib/queries";
import { normalizeAccent, THEMES } from "@/lib/themes";

export const dynamic = "force-dynamic";

const MODES = ["dark", "light"];
const ACCENTS = THEMES.map((t) => t.id);
const REPEATS = ["once", "daily", "weekdays"];
const MISSIONS = ["math", "tiles", "mix"];
const LEVELS = ["normal", "hard", "brutal"];

function validTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function publicPrefs(row: Awaited<ReturnType<typeof getPrefs>>) {
  return {
    mode: row.mode,
    accent: normalizeAccent(row.accent),
    username: row.username,
    lockEnabled: row.lockEnabled,
    lockUser: row.lockUser,
    lockPlan: row.lockPlan,
    lockExpires: row.lockExpires ? row.lockExpires.toISOString() : null,
    notifyEnabled: row.notifyEnabled,
    hapticsEnabled: row.hapticsEnabled,
    tz: row.tz,
    alarmEnabled: row.alarmEnabled,
    alarmTime: row.alarmTime,
    alarmRepeat: row.alarmRepeat,
    alarmMission: row.alarmMission,
    alarmLevel: row.alarmLevel,
    alarmLastFired: row.alarmLastFired,
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    return Response.json({ prefs: publicPrefs(await getPrefs(user.id)) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/prefs failed", error);
    return Response.json({ error: "Could not load preferences." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const patch: PrefsPatch = {};

    if (typeof body.mode === "string" && MODES.includes(body.mode)) patch.mode = body.mode;
    if (typeof body.accent === "string") {
      const norm = normalizeAccent(body.accent);
      if (ACCENTS.includes(norm)) patch.accent = norm;
    }
    if (typeof body.username === "string") {
      const name = body.username.trim().slice(0, 24);
      if (name) patch.username = name;
    }
    if (typeof body.notifyEnabled === "boolean") patch.notifyEnabled = body.notifyEnabled;
    if (typeof body.hapticsEnabled === "boolean") patch.hapticsEnabled = body.hapticsEnabled;
    if (typeof body.tz === "string" && body.tz.length <= 64 && validTimeZone(body.tz)) patch.tz = body.tz;

    if (typeof body.alarmEnabled === "boolean") patch.alarmEnabled = body.alarmEnabled;
    if (typeof body.alarmTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.alarmTime)) {
      patch.alarmTime = body.alarmTime;
    }
    if (typeof body.alarmRepeat === "string" && REPEATS.includes(body.alarmRepeat)) patch.alarmRepeat = body.alarmRepeat;
    if (typeof body.alarmMission === "string" && MISSIONS.includes(body.alarmMission)) patch.alarmMission = body.alarmMission;
    if (typeof body.alarmLevel === "string" && LEVELS.includes(body.alarmLevel)) patch.alarmLevel = body.alarmLevel;
    if (body.alarmLastFired === null || (typeof body.alarmLastFired === "string" && body.alarmLastFired.length <= 32)) {
      patch.alarmLastFired = body.alarmLastFired as string | null;
    }

    const row = await updatePrefs(user.id, patch);
    return Response.json({ prefs: publicPrefs(row) });
  } catch (error) {
    console.error("PATCH /api/prefs failed", error);
    return Response.json({ error: "Could not save preferences." }, { status: 500 });
  }
}
