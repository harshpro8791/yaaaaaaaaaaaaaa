import { getSessionUser, unauthorized } from "@/lib/auth";
import { resetAllData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    await resetAllData(user.id);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("POST /api/reset failed", error);
    return Response.json({ error: "Could not clear data." }, { status: 500 });
  }
}
