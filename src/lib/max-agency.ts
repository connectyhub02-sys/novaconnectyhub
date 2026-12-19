import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listFormations, saveFormation, schoolActivities, schoolRoles } from "@/lib/admin/agent-school";
import { companyJournal } from "@/lib/client-os/agent-journal";
import { listCatalog, saveOffer, savePackage } from "@/lib/admin/agent-catalog";

// Max as director of the Agent School, supervisor of the agents working for clients and
// operator of the head office's paid traffic. Every write goes through the same rules as the panel.

type Input = Record<string, unknown> & { action: string; query?: unknown; organizationId?: string };

const text = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";

async function headOffice(client: SupabaseClient) {
  const { data } = await client.from("organizations").select("id").eq("slug", "connectyhub-platform-whatsapp")
    .eq("plan_code", "internal").eq("status", "active").single();
  if (!data) throw Error("Sede da ConnectyHub não encontrada.");
  return String(data.id);
}

/** school: summary, or formations of one activity and/or role with their content. */
export async function maxSchool(client: SupabaseClient, input: Input) {
  const all = await listFormations(client);
  const activity = text(input.activityId, 60), role = text(input.roleId, 40);
  const counts = { total: all.length, trained: 0, training: 0, empty: 0 } as Record<string, number>;
  for (const f of all) counts[f.status] += 1;
  if (!activity && !role) {
    return {
      counts, roles: schoolRoles.map((r) => ({ id: r.id, name: r.name, title: r.title })),
      activities: schoolActivities.map((a) => ({ id: a.id, label: a.label, kind: a.kind })),
      trained: all.filter((f) => f.status !== "empty").map((f) => ({ id: f.id, roleId: f.roleId, activityId: f.activityId, status: f.status, version: f.version })),
      note: "Informe activityId e/ou roleId para ler o conteúdo das formações.",
    };
  }
  return { counts, formations: all.filter((f) => (!activity || f.activityId === activity) && (!role || f.roleId === role)).slice(0, 40) };
}

/** school_save: Max writes or publishes a formation (status trained needs skills and knowledge). */
export async function maxSchoolSave(client: SupabaseClient, input: Input, actorId: string) {
  const role = text(input.roleId, 40), activity = text(input.activityId, 60);
  const formation = (await listFormations(client)).find((f) => f.roleId === role && f.activityId === activity);
  if (!formation) throw Error("Função ou ramo inexistente na Escola.");
  return { saved: true, formation: await saveFormation(client, { id: formation.id, status: input.status, skills: input.skills, knowledge: input.knowledge, userId: actorId }) };
}

/**
 * agents_watch: how the agents working for clients are doing. Without organizationId, a ranking of
 * companies with problems in the last 24 hours; with it, the detail of that company.
 */
export async function maxAgentsWatch(client: SupabaseClient, input: Input) {
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  if (input.organizationId) {
    const org = input.organizationId;
    const [company, agents, runs, journal] = await Promise.all([
      client.from("organizations").select("id,name,plan_code,status,business_activity").eq("id", org).maybeSingle(),
      client.from("agent_registry").select("id,name,status,metadata").eq("organization_id", org).neq("status", "archived").limit(50),
      client.from("agent_runs").select("agent_id,run_status,error_message,started_at,cost_credits").eq("organization_id", org).gte("started_at", since).order("started_at", { ascending: false }).limit(300),
      companyJournal(client, org, 20),
    ]);
    const rows = runs.data ?? [];
    const byAgent = (agents.data ?? []).map((a) => {
      const own = rows.filter((r) => r.agent_id === a.id);
      return {
        id: a.id, name: a.name, status: a.status, runs24h: own.length,
        failed24h: own.filter((r) => r.run_status === "failed").length,
        credits24h: own.reduce((s, r) => s + Number(r.cost_credits || 0), 0),
        lastErrors: own.filter((r) => r.error_message).slice(0, 3).map((r) => String(r.error_message).slice(0, 200)),
      };
    });
    return { company: company.data, agents: byAgent, journal, observedSince: since };
  }
  const { data: runs } = await client.from("agent_runs").select("organization_id,run_status,cost_credits").gte("started_at", since).limit(20000);
  const stats = new Map<string, { runs: number; failed: number; credits: number }>();
  for (const r of runs ?? []) {
    const s = stats.get(r.organization_id) ?? { runs: 0, failed: 0, credits: 0 };
    s.runs += 1; if (r.run_status === "failed") s.failed += 1; s.credits += Number(r.cost_credits || 0);
    stats.set(r.organization_id, s);
  }
  const ids = [...stats.keys()];
  const { data: orgs } = ids.length ? await client.from("organizations").select("id,name,plan_code,business_activity").in("id", ids) : { data: [] };
  const companies = (orgs ?? []).map((o) => ({ ...o, ...stats.get(o.id)!, failureRate: stats.get(o.id)!.runs ? Math.round(stats.get(o.id)!.failed / stats.get(o.id)!.runs * 100) : 0 }))
    .sort((a, b) => b.failed - a.failed || b.runs - a.runs);
  const { count: withoutActivity } = await client.from("organizations").select("id", { count: "exact", head: true })
    .is("business_activity", null).neq("plan_code", "internal").not("status", "in", "(archived,cancelled,canceled,deleted)");
  return {
    observedSince: since, companiesWithActivity: companies.length,
    attention: companies.filter((c) => c.failed > 0).slice(0, 15), busiest: companies.slice(0, 10),
    companiesWithoutBusinessActivity: withoutActivity ?? 0,
  };
}

/** meta_ads with query: readiness (default), campaigns, insights, history, opportunities. */
export async function maxMetaAds(client: SupabaseClient, input: Input) {
  const org = input.organizationId ?? await headOffice(client);
  const query = text(input.query, 20) || "readiness";
  if (query === "readiness") return { organizationId: org, ...await (await import("@/lib/meta/ads-readiness")).metaAdsReadiness(client, org) };
  if (query === "history") return { organizationId: org, executions: await (await import("@/lib/meta/campaign-execution")).campaignHistory(client, org) };
  if (query === "insights") {
    const { getMetaAdsAnalytics } = await import("@/lib/meta/ads-analytics");
    return { ...await getMetaAdsAnalytics(client, org, { since: text(input.since, 10) || null, until: text(input.until, 10) || null, selectedAccountOnly: true }) };
  }
  if (query === "campaigns" || query === "opportunities") {
    const { loadAdsLeadsContext } = await import("@/lib/meta/ads-leads-context");
    const { runAdsMcpReport } = await import("@/lib/meta/ads-mcp");
    return { organizationId: org, report: await runAdsMcpReport(await loadAdsLeadsContext(client, org), query) };
  }
  throw Error("Consulta de Meta Ads inválida.");
}

/**
 * meta_campaign: prepare a campaign from an approved creative proposal and create it PAUSED.
 * Activation (which spends money) stays with Magno in the panel, with the budget approval.
 */
export async function maxMetaCampaign(client: SupabaseClient, input: Input, actorId: string) {
  const org = input.organizationId ?? await headOffice(client);
  const ops = await import("@/lib/meta/campaign-execution");
  const op = text(input.op, 20);
  if (op === "prepare") return { organizationId: org, executions: await ops.prepareCampaign(client, org, actorId, text(input.proposalId, 36), input.settings) };
  if (op === "create_paused" || op === "pause") return { organizationId: org, executions: await ops.executeCampaign(client, org, actorId, text(input.executionId, 36), op, null) };
  throw Error("Operação de campanha inválida. Ativar campanha é feito pelo Magno no painel.");
}

/** google_ads: account diagnostics and the traffic overview of the head office or a company. */
export async function maxGoogleAds(client: SupabaseClient, input: Input) {
  const org = input.organizationId ?? await headOffice(client);
  const [{ adsDiagnostics }, { getClientTrafficOverview }] = await Promise.all([import("@/lib/google/ads-diagnostics"), import("@/lib/traffic/admin-traffic")]);
  const [diagnostics, overview] = await Promise.allSettled([adsDiagnostics(client, org), getClientTrafficOverview(org)]);
  return {
    organizationId: org,
    diagnostics: diagnostics.status === "fulfilled" ? diagnostics.value : { error: diagnostics.reason instanceof Error ? diagnostics.reason.message : "Indisponível." },
    overview: overview.status === "fulfilled" ? overview.value : { error: "Visão de tráfego indisponível." },
  };
}

// The panel's own rules refuse invalid operations with a readable reason; Max receives it as
// result.error (the desktop helper does not read bodies of failed responses).
export async function maxAgency(client: SupabaseClient, input: Input, actorId: string) {
  try { return await runAgency(client, input, actorId); }
  catch (error) {
    const message = error instanceof Error ? error.message : "";
    return { error: message && message.length < 300 && !/key|token|secret|password/i.test(message) ? message : "Operação indisponível agora." };
  }
}
async function runAgency(client: SupabaseClient, input: Input, actorId: string) {
  switch (input.action) {
    case "school": return maxSchool(client, input);
    case "school_save": return maxSchoolSave(client, input, actorId);
    case "catalog": return listCatalog(client);
    case "catalog_save": return input.kind === "package" ? { package: await savePackage(client, input, actorId) } : { offer: await saveOffer(client, input, actorId) };
    case "agents_watch": return maxAgentsWatch(client, input);
    case "meta_ads": return maxMetaAds(client, input);
    case "meta_campaign": return maxMetaCampaign(client, input, actorId);
    case "google_ads": return maxGoogleAds(client, input);
  }
  throw Error("Operação inválida.");
}
