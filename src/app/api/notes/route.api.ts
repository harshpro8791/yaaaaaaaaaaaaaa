import { getSessionUser, unauthorized } from "@/lib/auth";
import { createNote, getNotes } from "@/lib/queries";

export const dynamic = "force-dynamic";

const MAX_IMAGE_CHARS = 700_000; // ~500KB binary as base64
const MAX_THUMB_CHARS = 80_000;

function cleanImage(value: unknown, max: number): string | null {
  if (typeof value !== "string" || !value.startsWith("data:image/")) return null;
  return value.length <= max ? value : null;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    return Response.json({ notes: await getNotes(user.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/notes failed", error);
    return Response.json({ error: "Could not load notes." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 80) : "";
    const text = typeof body.body === "string" ? body.body.slice(0, 6000) : "";
    const image = cleanImage(body.image, MAX_IMAGE_CHARS);
    const thumb = image ? cleanImage(body.thumb, MAX_THUMB_CHARS) : null;

    if (!text.trim() && !image && !title) {
      return Response.json({ error: "Write something or attach a photo first." }, { status: 400 });
    }

    const note = await createNote(user.id, { title: title || "Untitled page", body: text, image, thumb });
    return Response.json({ note }, { status: 201 });
  } catch (error) {
    console.error("POST /api/notes failed", error);
    return Response.json({ error: "Could not save that page." }, { status: 500 });
  }
}
