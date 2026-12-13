import { getSessionUser, unauthorized } from "@/lib/auth";
import { setPenaltyDone } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const penaltyId = Number(id);
  if (!Number.isInteger(penaltyId)) return Response.json({ error: "Unknown penalty." }, { status: 400 });
  try {
    const body = (await request.json()) as { done?: unknown };
    if (typeof body.done !== "boolean") return Response.json({ error: "done must be true/false." }, { status: 400 });
    const penalty = await setPenaltyDone(user.id, penaltyId, body.done);
    if (!penalty) return Response.json({ error: "Penalty not found." }, { status: 404 });
    return Response.json({ penalty });
  } catch (error) {
    console.error("PATCH /api/penalties/[id] failed", error);
    return Response.json({ error: "Could not update penalty." }, { status: 500 });
  }
}
