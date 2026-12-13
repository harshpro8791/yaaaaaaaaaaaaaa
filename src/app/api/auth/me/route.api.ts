import { resolveLicenseUser, toAccount } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Sync the device's offline pass with the server (activation, expiry, revocation). */
export async function GET() {
  const result = await resolveLicenseUser();
  if (!("user" in result)) {
    return Response.json({ error: "A valid ID-pass is required.", reason: result.reason }, { status: 401 });
  }
  return Response.json({ account: toAccount(result.user) }, { headers: { "Cache-Control": "no-store" } });
}
