import 'server-only';
import { getOrganizationPlanLimits } from "@/lib/billing/trial";
import { readWhatsappInstanceProfileImageUrl } from "@/lib/whatsapp/instance-profile-image";
import { createServiceClient } from "@/lib/supabase/service";
import { officeRoster, type OfficeSnapshot } from "@/lib/client-os/office";


export async function readOffice(org:string) {
  const client = createServiceClient();
  const now = Date.now();
  const [agents, channels, runs, limits, floor] = await Promise.all([
    client.from("agent_registry").select("organization_id,id,name,persona_name,status,avatar_url,scope,metadata")
      .eq("organization_id", org).eq("scope", "organization").contains("metadata", { client_created: true, agent_kind: "whatsapp" })
      .order("created_at").limit(501),
    client.from("whatsapp_instances").select("organization_id,status,metadata")
      .eq("organization_id", org).neq("status", "archived").limit(501),
    client.from("agent_runs").select("organization_id,agent_id,run_status,started_at,finished_at")
      .eq("organization_id", org).eq("run_status", "running").is("finished_at", null)
      .gte("started_at", new Date(now - 300_000).toISOString()).limit(501),
    getOrganizationPlanLimits({ organizationId: org, client }).catch(() => null),
    contractFloor(client, org),
  ]);
  if (agents.error || !agents.data) return null;
  const links = channels.error || (channels.data?.length ?? 0) > 500 ? null : channels.data;
  const activity = runs.error || (runs.data?.length ?? 0) > 500 ? null : runs.data;
  const portraits = new Map<string, string>();
  for (const link of links ?? []) {
    if (link.organization_id !== org || link.status !== "connected" || !link.metadata?.agent_id) continue;
    const image = readWhatsappInstanceProfileImageUrl(link.metadata);
    if (image) portraits.set(link.metadata.agent_id, image);
  }
  const snapshot: OfficeSnapshot = {
    floor,
    organizationId: org, observedAt: new Date(now).toISOString(),
    plan: limits ? { code: limits.planCode, agentLimit: limits.agentLimit } : null,
    attendants: officeRoster(org, agents.data.slice(0, 500), links, activity, now)
      .map(a => ({ ...a, avatar: a.avatar || portraits.get(a.id) || null })),
    partial: agents.data.length > 500 || !links || !activity,
  };
  return snapshot;
}

/** Every company of one contract shares the floor of the main company. */
async function contractFloor(client: ReturnType<typeof createServiceClient>, org: string) {
  const { data: company } = await client.from("organizations").select("billing_organization_id").eq("id", org).maybeSingle();
  const main = company?.billing_organization_id ?? org;
  const { data } = await client.from("office_floors").select("floor").eq("organization_id", main).maybeSingle();
  if (data?.floor) return data.floor as number;
  const own = main === org ? null : await client.from("office_floors").select("floor").eq("organization_id", org).maybeSingle();
  return (own?.data?.floor as number | undefined) ?? null;
}
