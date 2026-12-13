import { getSessionUser, unauthorized } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push";
import { randomMentorQuote } from "@/lib/quotes";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const { mentor, quote } = randomMentorQuote();
    const result = await sendPushToUser(user.id, {
      title: `${mentor.name} · ${mentor.title}`,
      body: quote,
      icon: mentor.image ?? "/icons/icon-192.png",
      tag: "quote",
      url: "/",
    });
    return Response.json(result);
  } catch (error) {
    console.error("POST /api/push/test failed", error);
    return Response.json({ error: "Could not send test push." }, { status: 500 });
  }
}
