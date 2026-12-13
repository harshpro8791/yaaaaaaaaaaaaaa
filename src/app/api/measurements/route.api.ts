import { getSessionUser, unauthorized } from "@/lib/auth";
import { isValidKey, todayKey } from "@/lib/dates";
import { getMeasurements, logMeasurement } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const METRIC_KINDS = ["weight", "sleep", "water", "mood", "energy"] as const;

const RANGES: Record<string, [number, number]> = {
  weight: [20, 300],
  sleep: [0, 24],
  water: [0, 15],
  mood: [1, 5],
  energy: [1, 5],
};

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    return Response.json(
      { measurements: await getMeasurements(user.id) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("GET /api/measurements failed", error);
    return Response.json({ error: "Could not load measurements." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const kind = typeof body.kind === "string" ? body.kind : "";
    const day = typeof body.day === "string" && isValidKey(body.day) ? body.day : todayKey();
    const value = Number(body.value);

    if (!METRIC_KINDS.includes(kind as (typeof METRIC_KINDS)[number])) {
      return Response.json({ error: "Unknown metric." }, { status: 400 });
    }
    const [min, max] = RANGES[kind];
    if (!Number.isFinite(value) || value < min || value > max) {
      return Response.json({ error: `Value must be between ${min} and ${max}.` }, { status: 400 });
    }

    const row = await logMeasurement(user.id, day, kind, Math.round(value * 10) / 10);
    return Response.json({ measurement: row }, { status: 201 });
  } catch (error) {
    console.error("POST /api/measurements failed", error);
    return Response.json({ error: "Could not save that measurement." }, { status: 500 });
  }
}
