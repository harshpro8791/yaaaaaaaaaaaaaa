import { getSessionUser, unauthorized } from "@/lib/auth";
import { countSubscriptions, getVapidPublicKey, removeSubscription, saveSubscription } from "@/lib/push";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const [publicKey, subscribed] = await Promise.all([getVapidPublicKey(), countSubscriptions(user.id)]);
    return Response.json({ publicKey, subscribed }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/push failed", error);
    return Response.json({ error: "Push unavailable." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const body = (await request.json()) as { subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } };
    const sub = body.subscription;
    if (
      !sub ||
      typeof sub.endpoint !== "string" ||
      !sub.endpoint.startsWith("https://") ||
      typeof sub.keys?.p256dh !== "string" ||
      typeof sub.keys?.auth !== "string"
    ) {
      return Response.json({ error: "Invalid subscription." }, { status: 400 });
    }
    await saveSubscription(user.id, { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("POST /api/push failed", error);
    return Response.json({ error: "Could not save subscription." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const body = (await request.json().catch(() => ({}))) as { endpoint?: unknown };
    if (typeof body.endpoint === "string") await removeSubscription(body.endpoint);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/push failed", error);
    return Response.json({ error: "Could not remove subscription." }, { status: 500 });
  }
}
