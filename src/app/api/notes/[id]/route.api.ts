import { getSessionUser, unauthorized } from "@/lib/auth";
import { deleteNote, getNote, updateNote } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const MAX_IMAGE_CHARS = 700_000;
const MAX_THUMB_CHARS = 80_000;

async function noteId(params: Params["params"]): Promise<number | null> {
  const { id } = await params;
  const value = Number(id);
  return Number.isInteger(value) ? value : null;
}

/** Single page including its full photo (the list only carries thumbnails). */
export async function GET(_request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const id = await noteId(params);
  if (id === null) return Response.json({ error: "Unknown page." }, { status: 400 });
  try {
    const note = await getNote(user.id, id);
    if (!note) return Response.json({ error: "Page not found." }, { status: 404 });
    return Response.json({ note }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/notes/[id] failed", error);
    return Response.json({ error: "Could not load that page." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const id = await noteId(params);
  if (id === null) return Response.json({ error: "Unknown page." }, { status: 400 });

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const patch: { title?: string; body?: string; image?: string | null; thumb?: string | null; pinned?: boolean } = {};

    if (typeof body.title === "string") patch.title = body.title.trim().slice(0, 80) || "Untitled page";
    if (typeof body.body === "string") patch.body = body.body.slice(0, 6000);

    if (body.image === null) {
      patch.image = null;
    } else if (typeof body.image === "string" && body.image.startsWith("data:image/")) {
      if (body.image.length > MAX_IMAGE_CHARS) {
        return Response.json({ error: "Photo is too large." }, { status: 400 });
      }
      patch.image = body.image;
    }

    if (typeof body.thumb === "string" && body.thumb.startsWith("data:image/") && body.thumb.length <= MAX_THUMB_CHARS) {
      patch.thumb = body.thumb;
    }

    if (typeof body.pinned === "boolean") patch.pinned = body.pinned;

    const note = await updateNote(user.id, id, patch);
    if (!note) return Response.json({ error: "Page not found." }, { status: 404 });
    return Response.json({ note });
  } catch (error) {
    console.error("PATCH /api/notes/[id] failed", error);
    return Response.json({ error: "Could not update that page." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const id = await noteId(params);
  if (id === null) return Response.json({ error: "Unknown page." }, { status: 400 });
  try {
    const ok = await deleteNote(user.id, id);
    if (!ok) return Response.json({ error: "Page not found." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/notes/[id] failed", error);
    return Response.json({ error: "Could not delete that page." }, { status: 500 });
  }
}
