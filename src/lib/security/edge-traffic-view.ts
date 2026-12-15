import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { EdgeKind } from "@/lib/security/edge-traffic";

export const edgeKinds: EdgeKind[] = ["pessoa", "robo_conhecido", "servidor", "automacao", "ataque"];

export type EdgeIpRow = {
  ip: string; kind: EdgeKind; first_seen_at: string; last_seen_at: string; requests_total: number; attack_hits_total: number;
  country: string | null; city: string | null; network_org: string | null; user_agent: string | null; last_paths: string[]; last_attack_paths: string[];
};
export type EdgeBlockRow = { id: string; ip: string; reason: string; source: "automatico" | "manual"; created_at: string; expires_at: string | null; lifted_at: string | null };
export type EdgeSummary = {
  kinds: Array<{ kind: EdgeKind; requests: number; ips: number }>;
  countries: Array<{ country: string; requests: number; people: number | null; robots: number | null; attacks: number | null; ips: number }>;
  hours: Array<{ hour: string; pessoa: number; robos: number; ataque: number }>;
  attack_paths: Array<{ path: string; ips: number }>;
};
export type EdgeGuardState = { collected_at: string | null; firewall_synced_at: string | null; firewall_blocked_count: number | null; firewall_dropped_packets: number | null; firewall_flood_dropped_packets: number | null };

const ipColumns = "ip,kind,first_seen_at,last_seen_at,requests_total,attack_hits_total,country,city,network_org,user_agent,last_paths,last_attack_paths";

export function isActiveBlock(block: Pick<EdgeBlockRow, "lifted_at" | "expires_at">, now = Date.now()) {
  return !block.lifted_at && (!block.expires_at || Date.parse(block.expires_at) > now);
}

export async function loadEdgeOverview(client: SupabaseClient, input: { hours: number; kind: EdgeKind | "bloqueados" | null }) {
  const since = new Date(Date.now() - input.hours * 3_600_000).toISOString();
  let ips = client.from("edge_ips").select(ipColumns).gte("last_seen_at", since).order("last_seen_at", { ascending: false }).limit(200);
  if (input.kind && input.kind !== "bloqueados") ips = ips.eq("kind", input.kind);
  const [summary, ipRows, blocks, allowlist, state] = await Promise.all([
    client.rpc("edge_traffic_summary", { p_hours: input.hours }),
    ips,
    client.from("edge_ip_blocks").select("id,ip,reason,source,created_at,expires_at,lifted_at").is("lifted_at", null).order("created_at", { ascending: false }).limit(500),
    client.from("edge_ip_allowlist").select("ip,label,created_at").order("created_at"),
    client.from("edge_guard_state").select("collected_at,firewall_synced_at,firewall_blocked_count,firewall_dropped_packets,firewall_flood_dropped_packets").eq("id", 1).maybeSingle(),
  ]);
  const now = Date.now();
  const activeBlocks = ((blocks.data ?? []) as EdgeBlockRow[]).filter(block => isActiveBlock(block, now));
  let rows = (ipRows.data ?? []) as EdgeIpRow[];
  if (input.kind === "bloqueados") {
    const blockedIps = activeBlocks.map(block => block.ip).slice(0, 200);
    const { data } = blockedIps.length ? await client.from("edge_ips").select(ipColumns).in("ip", blockedIps) : { data: [] };
    const known = new Map(((data ?? []) as EdgeIpRow[]).map(row => [row.ip, row]));
    rows = blockedIps.map(ip => known.get(ip) ?? { ip, kind: "ataque", first_seen_at: "", last_seen_at: "", requests_total: 0, attack_hits_total: 0, country: null, city: null, network_org: null, user_agent: null, last_paths: [], last_attack_paths: [] });
  }
  return {
    now,
    unavailable: Boolean(summary.error || ipRows.error),
    summary: (summary.data ?? { kinds: [], countries: [], hours: [], attack_paths: [] }) as EdgeSummary,
    ips: rows,
    activeBlocks,
    allowlist: (allowlist.data ?? []) as Array<{ ip: string; label: string; created_at: string }>,
    state: (state.data ?? null) as EdgeGuardState | null,
  };
}

export async function loadEdgeIpFile(client: SupabaseClient, ip: string) {
  const [profile, minutes, blocks] = await Promise.all([
    client.from("edge_ips").select(ipColumns).eq("ip", ip).maybeSingle(),
    client.from("edge_traffic_minutes").select("bucket,kind,requests,attack_hits,errors,login_posts,hosts,sample_paths").eq("ip", ip).order("bucket", { ascending: false }).limit(40),
    client.from("edge_ip_blocks").select("id,ip,reason,source,created_at,expires_at,lifted_at").eq("ip", ip).order("created_at", { ascending: false }).limit(20),
  ]);
  return {
    profile: (profile.data ?? null) as EdgeIpRow | null,
    minutes: (minutes.data ?? []) as Array<{ bucket: string; kind: EdgeKind; requests: number; attack_hits: number; errors: number; login_posts: number; hosts: string[]; sample_paths: string[] }>,
    blocks: (blocks.data ?? []) as EdgeBlockRow[],
  };
}
