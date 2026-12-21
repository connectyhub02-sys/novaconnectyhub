import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, type AdsLeadsContext } from "./ads-leads-context";
import { recordAgentWork } from "@/lib/client-os/agent-journal";
import { parseMoney, scoreCampaigns, type JourneyEvent } from "./lead-scoreboard";

/**
 * The lead file as the core of the ecosystem: every source (Meta form, WhatsApp ad click, store visit, panel campaigns,
 * CRM status and paid orders) becomes an append-only event of the lead, with how sure we are about the ad origin.
 * Re-running is safe: each event has a stable key and existing keys are skipped.
 */
type Row = Record<string, unknown>;
type NewEvent = Omit<JourneyEvent, "lead_id"> & { lead_id: string | null; event_key: string; channel?: string | null; summary?: string | null; evidence?: Row; currency?: string | null };
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const metaId = (v: unknown) => { const s = String(v ?? ""); return /^\d{1,30}$/.test(s) ? s : null; };
const paidSource = /facebook|instagram|^fb$|^ig$|^meta$|messenger|audience_network/i;

/** Ad → ad set and campaign, read once per run. */
function adResolver(ctx: AdsLeadsContext | null) {
  const cache = new Map<string, Promise<{ adset: string | null; campaign: string | null }>>();
  return (ad: string | null) => {
    if (!ad || !ctx) return Promise.resolve({ adset: null, campaign: null });
    if (!cache.has(ad)) cache.set(ad, adsLeadsGraph(ctx, ad, { fields: "adset_id,campaign_id" }, false)
      .then(r => ({ adset: metaId(r.adset_id), campaign: metaId(r.campaign_id) })).catch(() => ({ adset: null, campaign: null })));
    return cache.get(ad)!;
  };
}

async function insertNew(client: SupabaseClient, organizationId: string, events: NewEvent[]) {
  if (!events.length) return 0;
  let written = 0;
  for (let i = 0; i < events.length; i += 200) {
    const chunk = events.slice(i, i + 200).map(e => ({ organization_id: organizationId, ...e, evidence: e.evidence ?? {} }));
    const saved = await client.from("lead_journey_events").upsert(chunk, { onConflict: "organization_id,event_key", ignoreDuplicates: true }).select("id");
    if (saved.error) throw new Error("Não foi possível registrar a jornada dos leads.");
    written += saved.data?.length ?? 0;
  }
  return written;
}

export async function syncLeadJourney(client: SupabaseClient, organizationId: string, sinceDays = 120) {
  const since = new Date(Date.now() - sinceDays * 86400000).toISOString();
  const ctx = await loadAdsLeadsContext(client, organizationId).catch(() => null);
  const resolve = adResolver(ctx);
  const events: NewEvent[] = [];

  const leads = await client.from("leads").select("id,channel,source,phone_number,status,metadata,created_at,updated_at")
    .eq("organization_id", organizationId).gte("updated_at", since).limit(5000);
  if (leads.error) throw new Error("Não foi possível ler os leads.");
  const byPhone = new Map<string, string>();
  for (const lead of leads.data ?? []) {
    const phone = digits(lead.phone_number);
    if (phone) byPhone.set(phone.slice(-11), String(lead.id));
    const md = metaRecord(lead.metadata);
    events.push({ lead_id: String(lead.id), event_key: `created:${lead.id}`, event_type: "lead_created", occurred_at: String(lead.created_at),
      confidence: "desconhecida", channel: String(lead.channel ?? "") || null, summary: `Entrou pelo ${lead.source === "meta_lead_ads" ? "formulário da Meta" : String(lead.channel ?? "canal")}`,
      evidence: { source: lead.source ?? null } });
    // Meta instant form: the ad comes with the lead, so the origin is confirmed.
    if (lead.source === "meta_lead_ads") {
      const ad = metaId(md.meta_ad_id), ids = await resolve(ad);
      events.push({ lead_id: String(lead.id), event_key: `touch:form:${md.meta_leadgen_id ?? lead.id}`, event_type: "ad_touch", occurred_at: String(md.submitted_at ?? lead.created_at),
        confidence: ad ? "confirmada" : "estimada", channel: "formulario", meta_ad_id: ad, meta_adset_id: ids.adset, meta_campaign_id: ids.campaign,
        summary: "Preencheu o formulário do anúncio", evidence: { form_id: md.meta_form_id ?? null, leadgen_id: md.meta_leadgen_id ?? null } });
    }
    // Qualification as the CRM records it (status, or the attendant agent's temperature).
    const temperature = String(md.lead_temperature ?? metaRecord(md.lead_qualification).temperature ?? "").toLowerCase();
    if (lead.status === "qualified" || lead.status === "won" || temperature === "quente")
      events.push({ lead_id: String(lead.id), event_key: `qualified:${lead.id}`, event_type: "qualified", occurred_at: String(lead.updated_at),
        confidence: "confirmada", summary: lead.status === "won" ? "Marcado como ganho no CRM" : "Qualificado no atendimento", evidence: { status: lead.status, temperature: temperature || null } });
  }

  // Official WhatsApp: Meta sends the ad in the first message (click-to-WhatsApp).
  const clicks = await client.from("meta_whatsapp_ad_clicks").select("ctwa_clid,phone,source_id,source_type,headline,clicked_at")
    .eq("organization_id", organizationId).gte("clicked_at", since).limit(5000);
  for (const c of clicks.data ?? []) {
    const lead = byPhone.get(digits(c.phone).slice(-11)) ?? null;
    const ad = String(c.source_type ?? "").toLowerCase() === "ad" ? metaId(c.source_id) : null, ids = await resolve(ad);
    events.push({ lead_id: lead, event_key: `touch:ctwa:${c.ctwa_clid}`, event_type: "ad_touch", occurred_at: String(c.clicked_at), confidence: ad ? "confirmada" : "estimada",
      channel: "whatsapp", meta_ad_id: ad, meta_adset_id: ids.adset, meta_campaign_id: ids.campaign, summary: `Clicou no anúncio${c.headline ? ` "${String(c.headline).slice(0, 80)}"` : ""} e chamou no WhatsApp` });
  }

  // Store and site: our ads carry utm_campaign={{campaign.id}}; other Facebook/Instagram visits are estimates.
  const visits = await client.from("site_visitors").select("id,lead_id,utm_source,utm_medium,utm_campaign,referrer,landing_page,first_seen_at")
    .eq("organization_id", organizationId).not("lead_id", "is", null).gte("last_seen_at", since).limit(5000);
  for (const v of visits.data ?? []) {
    const campaign = metaId(v.utm_campaign), content = metaId(new URL(String(v.landing_page || "https://x.invalid"), "https://x.invalid").searchParams.get("utm_content"));
    const social = paidSource.test(String(v.utm_source ?? "")) || /facebook\.com|instagram\.com|fb\.me/i.test(String(v.referrer ?? ""));
    if (!campaign && !social) continue;
    events.push({ lead_id: String(v.lead_id), event_key: `touch:site:${v.id}`, event_type: "ad_touch", occurred_at: String(v.first_seen_at),
      confidence: campaign ? "confirmada" : "estimada", channel: "site", meta_campaign_id: campaign, meta_ad_id: content,
      summary: campaign ? "Chegou à loja pelo anúncio" : "Chegou à loja vindo do Facebook ou Instagram", evidence: { utm_source: v.utm_source ?? null, utm_medium: v.utm_medium ?? null } });
  }

  // Scanned WhatsApp (no click data): a new contact on a number that a running campaign pointed to is an estimate.
  const records = await client.from("meta_ad_campaign_records").select("campaign_id,whatsapp_phone,start_at,end_at,published_at")
    .eq("organization_id", organizationId).eq("destination", "WHATSAPP").not("published_at", "is", null);
  const scanned = (records.data ?? []).filter(r => r.whatsapp_phone);
  if (scanned.length) for (const lead of leads.data ?? []) {
    if (lead.source !== "uazapi_webhook") continue;
    const at = Date.parse(String(lead.created_at));
    const running = scanned.filter(r => at >= Date.parse(String(r.start_at ?? r.published_at)) && (!r.end_at || at <= Date.parse(String(r.end_at))));
    if (!running.length) continue;
    events.push({ lead_id: String(lead.id), event_key: `touch:estimate:${lead.id}`, event_type: "ad_touch", occurred_at: String(lead.created_at), confidence: "estimada",
      channel: "whatsapp", meta_campaign_id: running.length === 1 ? String(running[0].campaign_id) : null,
      summary: "Chamou no WhatsApp enquanto uma campanha para esse número estava no ar", evidence: { campaigns: running.map(r => r.campaign_id) } });
  }

  // Revenue: only confirmed paid orders of the store or the attendant.
  const orders = await client.from("sales_catalog_orders").select("id,lead_id,total,payment_status,updated_at")
    .eq("organization_id", organizationId).eq("payment_status", "confirmed").not("lead_id", "is", null).gte("updated_at", since).limit(5000);
  for (const o of orders.data ?? []) {
    events.push({ lead_id: String(o.lead_id), event_key: `sale:${o.id}`, event_type: "sale", occurred_at: String(o.updated_at), confidence: "confirmada",
      value_minor: parseMoney(o.total), currency: "BRL", summary: "Comprou (pagamento confirmado)", evidence: { order_id: o.id } });
  }
  return { written: await insertNew(client, organizationId, events), seen: events.length };
}

/** Records a campaign created through ConnectyHub, so later contacts can be matched to it. */
export async function recordCampaign(client: SupabaseClient, organizationId: string, row: { campaign_id: string; ad_account_id: string; name?: string; destination?: string; objective?: string; whatsapp_phone?: string | null; created_by?: "panel" | "gestor" | "api"; start_at?: string | null; end_at?: string | null; published_at?: string | null }) {
  const clean = Object.fromEntries(Object.entries({ organization_id: organizationId, ...row }).filter(([, v]) => v !== undefined));
  // Best effort: the campaign itself never fails because of this record.
  try { await client.from("meta_ad_campaign_records").upsert(clean, { onConflict: "organization_id,campaign_id" }); } catch { /* registro complementar */ }
}

export async function leadJourney(client: SupabaseClient, organizationId: string, leadId: string) {
  const rows = await client.from("lead_journey_events").select("event_type,occurred_at,confidence,channel,meta_campaign_id,meta_ad_id,value_minor,currency,summary")
    .eq("organization_id", organizationId).eq("lead_id", leadId).order("occurred_at").limit(300);
  if (rows.error) throw new Error("Não foi possível ler a jornada do lead.");
  const names = await campaignNames(client, organizationId, rows.data.map(r => r.meta_campaign_id).filter(Boolean) as string[]);
  const touches = rows.data.filter(r => r.event_type === "ad_touch");
  const rank = { confirmada: 0, estimada: 1, desconhecida: 2 } as Record<string, number>;
  const origin = [...touches].sort((a, b) => rank[a.confidence] - rank[b.confidence] || a.occurred_at.localeCompare(b.occurred_at))[0] ?? null;
  return { origin: origin ? { ...origin, campaign_name: origin.meta_campaign_id ? names.get(origin.meta_campaign_id) ?? null : null } : null,
    events: rows.data.map(r => ({ ...r, campaign_name: r.meta_campaign_id ? names.get(r.meta_campaign_id) ?? null : null })) };
}

async function campaignNames(client: SupabaseClient, organizationId: string, ids: string[]) {
  const map = new Map<string, string>();
  if (!ids.length) return map;
  const rows = await client.from("meta_ad_campaign_records").select("campaign_id,name").eq("organization_id", organizationId).in("campaign_id", [...new Set(ids)]);
  for (const r of rows.data ?? []) if (r.name) map.set(String(r.campaign_id), String(r.name));
  return map;
}

/** Scoreboard by campaign for the period: spend from Meta, results from the lead file. */
export async function leadScoreboard(client: SupabaseClient, organizationId: string, days = 30) {
  await syncLeadJourney(client, organizationId, Math.max(days, 30) + 30).catch(() => null);
  const since = new Date(Date.now() - days * 86400000);
  const ctx = await loadAdsLeadsContext(client, organizationId);
  const range = { since: since.toISOString().slice(0, 10), until: new Date().toISOString().slice(0, 10) };
  const spend = new Map<string, { name: string; spend: number }>();
  let after = "";
  for (let page = 0; page < 10; page++) {
    const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/insights`, { level: "campaign", fields: "campaign_id,campaign_name,spend", time_range: JSON.stringify(range), limit: "200", ...(after ? { after } : {}) }, false);
    for (const r of (Array.isArray(body.data) ? body.data : []).map(metaRecord)) spend.set(String(r.campaign_id), { name: String(r.campaign_name ?? r.campaign_id), spend: Number(r.spend) || 0 });
    after = String(metaRecord(metaRecord(body.paging).cursors).after ?? "");
    if (!metaRecord(body.paging).next || !after) break;
  }
  const account = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "currency" }, false).catch(() => ({ currency: "BRL" }));
  const events = await client.from("lead_journey_events").select("lead_id,event_type,occurred_at,confidence,meta_campaign_id,meta_adset_id,meta_ad_id,value_minor")
    .eq("organization_id", organizationId).in("event_type", ["ad_touch", "qualified", "sale"]).gte("occurred_at", new Date(since.getTime() - 60 * 86400000).toISOString()).limit(20000);
  if (events.error) throw new Error("Não foi possível ler a jornada dos leads.");
  const names = await campaignNames(client, organizationId, events.data.map(e => e.meta_campaign_id).filter(Boolean) as string[]);
  for (const [id, n] of names) if (!spend.has(id)) spend.set(id, { name: n, spend: 0 });
  return { currency: String(account.currency ?? "BRL"), days, ...scoreCampaigns(events.data as JourneyEvent[], spend, since.toISOString()) };
}

/**
 * Lead quality back to Meta (conversion leads): only for leads that came from a Meta instant form, identified by
 * Meta's own lead id. No name, phone or e-mail is sent. Each stage is sent once.
 */
export async function sendLeadQuality(client: SupabaseClient, organizationId: string) {
  const config = await client.from("meta_pixel_connections").select("pixel_id,enabled,test_event_code").eq("organization_id", organizationId).maybeSingle();
  if (config.error || !config.data?.pixel_id || !config.data.enabled) return { sent: 0 };
  const stages = await client.from("lead_journey_events").select("event_key,event_type,occurred_at,lead_id,value_minor")
    .eq("organization_id", organizationId).in("event_type", ["qualified", "sale"]).gte("occurred_at", new Date(Date.now() - 7 * 86400000).toISOString()).limit(500);
  if (stages.error || !stages.data.length) return { sent: 0 };
  const done = await client.from("lead_journey_events").select("event_key").eq("organization_id", organizationId).eq("event_type", "quality_sent")
    .in("event_key", stages.data.map(s => `quality:${s.event_key}`));
  const sentKeys = new Set((done.data ?? []).map(d => String(d.event_key)));
  const pending = stages.data.filter(s => s.lead_id && !sentKeys.has(`quality:${s.event_key}`));
  if (!pending.length) return { sent: 0 };
  const leads = await client.from("leads").select("id,metadata").eq("organization_id", organizationId).eq("source", "meta_lead_ads").in("id", pending.map(p => p.lead_id as string));
  const leadgen = new Map((leads.data ?? []).map(l => [String(l.id), metaId(metaRecord(l.metadata).meta_leadgen_id)]));
  const ctx = await loadAdsLeadsContext(client, organizationId).catch(() => null);
  if (!ctx) return { sent: 0 };
  let sent = 0;
  for (const p of pending) {
    const id = leadgen.get(String(p.lead_id));
    if (!id) continue;
    const event = { event_name: p.event_type === "sale" ? "Purchase" : "QualifiedLead", event_time: Math.floor(Date.parse(String(p.occurred_at)) / 1000), action_source: "system_generated",
      user_data: { lead_id: Number(id) }, custom_data: { event_source: "crm", lead_event_source: "ConnectyHub", ...(p.event_type === "sale" && p.value_minor ? { value: p.value_minor / 100, currency: "BRL" } : {}) } };
    const result = await adsLeadsGraph(ctx, `${config.data.pixel_id}/events`, { data: JSON.stringify([event]), ...(config.data.test_event_code ? { test_event_code: String(config.data.test_event_code) } : {}) }, false, "POST").catch(() => null);
    if (!result || result.events_received !== 1) continue;
    await insertNew(client, organizationId, [{ lead_id: String(p.lead_id), event_key: `quality:${p.event_key}`, event_type: "quality_sent", occurred_at: new Date().toISOString(), confidence: "confirmada",
      summary: p.event_type === "sale" ? "Venda informada à Meta" : "Qualificação informada à Meta", evidence: { stage: p.event_type } }]);
    sent++;
  }
  return { sent };
}

/** Every company with Meta Ads connected: refresh the lead files and send qualities back. */
export async function syncAllLeadJourneys(client: SupabaseClient) {
  const orgs = await client.from("organization_integrations").select("organization_id").eq("provider_id", "meta-ads").eq("status", "connected").limit(500);
  let written = 0, sent = 0, failed = 0;
  for (const o of orgs.data ?? []) {
    try {
      written += (await syncLeadJourney(client, String(o.organization_id), 3)).written;
      sent += (await sendLeadQuality(client, String(o.organization_id))).sent;
      // Once a day (08h in Brasília): funnel alerts go to the company's shared memory, read by the team and Max.
      const now = new Date();
      if (now.getUTCHours() === 11 && now.getUTCMinutes() < 30) {
        const board = await leadScoreboard(client, String(o.organization_id), 7).catch(() => null);
        for (const alert of board?.alerts ?? [])
          await recordAgentWork(client, { organizationId: String(o.organization_id), roleId: "meta", kind: "alert", summary: alert.text,
            ref: { campaign_id: alert.campaignId, level: alert.level }, dedupeKey: `meta-alert:${alert.campaignId}:${now.toISOString().slice(0, 10)}` });
      }
    } catch { failed++; }
  }
  return { companies: orgs.data?.length ?? 0, written, sent, failed };
}
