import { getSessionUser, listPasses, registerPass, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) return { error: unauthorized() };
  if (!user.isAdmin) return { error: Response.json({ error: "Admins only." }, { status: 403 }) };
  return { user };
}

export async function GET() {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;
  try {
    return Response.json({ passes: await listPasses() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/admin/passes failed", error);
    return Response.json({ error: "Could not load passes." }, { status: 500 });
  }
}

/** Register an ID generated (offline) in the app: { id: "H-XXXX-XXXX" } */
export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;
  try {
    const body = (await request.json().catch(() => ({}))) as { id?: unknown };
    if (typeof body.id !== "string") return Response.json({ error: "Missing ID." }, { status: 400 });
    const id = await registerPass(body.id);
    return Response.json({ ok: true, id }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not register pass." }, { status: 400 });
  }
}
