import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { firstVisits } from "./home-summary";

export async function loadHomeData(client:SupabaseClient, org:string, days:string[], now:Date) {
  const since=days[0]+"T00:00:00-03:00";
  const [visitors,published,scheduled,drafts,connections,social]=await Promise.all([
    client.from("site_visitors").select("first_seen_at,utm_source,utm_medium,referrer",{count:"exact"})
      .eq("organization_id",org).eq("is_bot",false).gte("first_seen_at",since).order("first_seen_at",{ascending:false}).limit(1000),
    client.from("social_deliveries").select("id",{head:true,count:"exact"}).eq("organization_id",org)
      .eq("status","published").gte("updated_at",since),
    client.from("social_posts").select("id",{head:true,count:"exact"}).eq("organization_id",org)
      .eq("state","approved").gt("scheduled_for",now.toISOString()),
    client.from("social_posts").select("id",{head:true,count:"exact"}).eq("organization_id",org).eq("state","draft"),
    client.from("organization_integrations").select("provider_id,property:metadata->>analytics_property_id").eq("organization_id",org).eq("status","connected"),
    client.from("social_connections").select("provider").eq("organization_id",org).eq("status","connected"),
  ]);
  const providers = new Set([...(connections.data??[]).map(r=>r.provider_id),...(social.data??[]).map(r=>r.provider)]);
  return {
    visitors:visitors.data && visitors.data.length===visitors.count ? firstVisits(days,visitors.data):null,
    visitorCount:visitors.count,
    published:published.count, scheduled:scheduled.count,drafts:drafts.count,
    analytics:!!connections.data?.some(r=>r.provider_id==="google-growth"&&r.property),
    connections:connections.error||social.error?null:providers.size,
  };
}
