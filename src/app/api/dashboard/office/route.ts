import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { readOffice } from "@/lib/client-os/read-office";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const unavailable = (status: number) => Response.json({ error: "Escritório indisponível." }, { status, headers });

export async function GET(request: Request) {
  const workspace = await getCurrentWorkspace();
  const org = workspace?.organization?.id;
  // The URL is a stale-tab guard. It can never select another tenant.
  if (!org || new URL(request.url).searchParams.get("companyId") !== org) return unavailable(403);
  const snapshot=await readOffice(org);
  if (!snapshot) return unavailable(503);
  return Response.json(snapshot, { headers });
}
