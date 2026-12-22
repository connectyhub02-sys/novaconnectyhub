import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
// Landmarks anyone can see in the city. The panel and the installed app read this same list.
const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60, stale-while-revalidate=300" };

export async function GET() {
  const { data, error } = await createServiceClient().from("universe_sites").select("key,name,activity,color,lot_x,lot_z")
    .eq("published", true).order("key").limit(60);
  if (error) return Response.json({ error: "Cidade indisponível." }, { status: 503, headers: { ...headers, "Cache-Control": "no-store" } });
  return Response.json({ version: 1, sites: (data ?? []).map(row => ({ key: row.key, name: row.name, activity: row.activity, color: row.color,
    lot: row.lot_x === null || row.lot_z === null ? null : [Number(row.lot_x), Number(row.lot_z)] })) }, { headers });
}
