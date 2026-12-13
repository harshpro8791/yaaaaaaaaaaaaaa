import { deletePass, getSessionUser, setPassDisabled, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

async function gate(params: Params["params"]) {
  const user = await getSessionUser();
  if (!user) return { error: unauthorized() };
  if (!user.isAdmin) return { error: Response.json({ error: "Admins only." }, { status: 403 }) };
  const { id } = await params;
  const passId = Number(id);
  if (!Number.isInteger(passId)) return { error: Response.json({ error: "Unknown pass." }, { status: 400 }) };
  if (passId === user.id) return { error: Response.json({ error: "You can't change your own admin pass here." }, { status: 400 }) };
  return { passId };
}

/** { action: "revoke" | "restore" } */
export async function PATCH(request: Request, { params }: Params) {
  const g = await gate(params);
  if ("error" in g) return g.error;
  try {
    const body = (await request.json().catch(() => ({}))) as { action?: unknown };
    if (body.action === "revoke") {
      await setPassDisabled(g.passId, true);
      return Response.json({ ok: true });
    }
    if (body.action === "restore") {
      await setPassDisabled(g.passId, false);
      return Response.json({ ok: true });
    }
    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/admin/passes/[id] failed", error);
    return Response.json({ error: "Could not update pass." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const g = await gate(params);
  if ("error" in g) return g.error;
  try {
    await deletePass(g.passId);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/passes/[id] failed", error);
    return Response.json({ error: "Could not delete pass." }, { status: 500 });
  }
}
