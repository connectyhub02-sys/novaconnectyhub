import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type SiteVisitorTemperature = "frio" | "morno" | "quente";
/** "robo" lists the robots (cloud servers, crawlers), kept out of the people counts. */
export type SiteVisitorFilter = SiteVisitorTemperature | "robo";

export type SiteVisitorRow = {
  visitor_cookie_id: string;
  lead_id: string | null;
  first_seen_at: string;
  last_seen_at: string;
  sessions_count: number;
  page_views: number;
  events_count: number;
  landing_page: string | null;
  last_page_path: string | null;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  push_granted: boolean;
  location_shared: boolean;
  cart_activity: boolean;
  whatsapp_clicked_at?: string | null;
  temperature: SiteVisitorTemperature;
  is_bot: boolean;
  bot_reason: string | null;
};

export type SiteVisitorJourneyStep = { at: string; title: string; detail: string | null };

const columns = "visitor_cookie_id,lead_id,first_seen_at,last_seen_at,sessions_count,page_views,events_count,landing_page,last_page_path,referrer,utm_source,utm_medium,utm_campaign,device_type,browser,os,city,region,country,push_granted,location_shared,cart_activity,whatsapp_clicked_at,temperature,is_bot,bot_reason";

export async function loadSiteVisitorsOverview(client: SupabaseClient, input: { organizationId: string; temperature?: SiteVisitorFilter | null; days?: number }) {
  const since = new Date(Date.now() - (input.days ?? 30) * 86_400_000).toISOString();
  const counts = await Promise.all((["frio", "morno", "quente", "robo"] as const).map(async (filter) => {
    let count = client.from("site_visitors").select("id", { count: "exact", head: true })
      .eq("organization_id", input.organizationId).gte("last_seen_at", since);
    count = filter === "robo" ? count.eq("is_bot", true) : count.eq("is_bot", false).eq("temperature", filter);
    return [filter, (await count).count ?? 0] as const;
  }));
  let query = client.from("site_visitors").select(columns).eq("organization_id", input.organizationId)
    .gte("last_seen_at", since).order("last_seen_at", { ascending: false }).limit(150);
  query = query.eq("is_bot", input.temperature === "robo");
  if (input.temperature && input.temperature !== "robo") query = query.eq("temperature", input.temperature);
  const { data, error } = await query;
  return {
    counts: Object.fromEntries(counts) as Record<SiteVisitorFilter, number>,
    visitors: (data ?? []) as SiteVisitorRow[],
    unavailable: Boolean(error),
  };
}

export async function loadSiteVisitorFile(client: SupabaseClient, input: { organizationId: string; visitorId: string; includePlatformEvents?: boolean }) {
  const { data: visitor } = await client.from("site_visitors").select(columns)
    .eq("organization_id", input.organizationId).eq("visitor_cookie_id", input.visitorId).maybeSingle();
  if (!visitor) return null;
  const row = visitor as SiteVisitorRow;
  let events = client.from("intelligence_events").select("occurred_at,event_type,title,payload")
    .eq("source_id", input.visitorId).order("occurred_at", { ascending: false }).limit(60);
  events = input.includePlatformEvents
    ? events.or(`organization_id.eq.${input.organizationId},organization_id.is.null`)
    : events.eq("organization_id", input.organizationId);
  const [{ data: eventRows }, lead] = await Promise.all([
    events,
    row.lead_id
      ? client.from("leads").select("display_name,phone_number,channel").eq("organization_id", input.organizationId).eq("id", row.lead_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const journey = ((eventRows ?? []) as Array<{ occurred_at: string; event_type: string; title: string | null; payload: Record<string, unknown> | null }>)
    .map(describeJourneyStep)
    .filter((step): step is SiteVisitorJourneyStep => Boolean(step));
  return { visitor: row, journey, lead: (lead.data ?? null) as { display_name: string | null; phone_number: string | null; channel: string | null } | null };
}

/** Plain words for each step of the visitor's path; technical noise is left out. */
export function describeJourneyStep(event: { occurred_at: string; event_type: string; title: string | null; payload: Record<string, unknown> | null }): SiteVisitorJourneyStep | null {
  const payload = event.payload ?? {};
  const page = typeof payload.page_path === "string" ? payload.page_path : null;
  const at = event.occurred_at;
  switch (event.event_type) {
    case "public_page_view":
    case "dashboard_page_view":
    case "page_view":
    case "pageview": return { at, title: "Abriu uma página", detail: page };
    case "gps_location_granted": return { at, title: "Compartilhou a localização", detail: null };
    case "push_subscription_saved":
    case "store_push_consent_granted": return { at, title: "Aceitou receber avisos", detail: null };
    case "push_permission_denied": return { at, title: "Recusou os avisos", detail: null };
    case "store_whatsapp_clicked": return { at, title: "Clicou no botão do WhatsApp", detail: page };
    case "store_whatsapp_handoff": return { at, title: "Enviou a mensagem pelo WhatsApp", detail: page };
    case "sales_catalog.store_newsletter_subscribed": return { at, title: "Deixou o e-mail na loja", detail: page };
    case "lead_files_merged": return { at, title: "Arquivos do mesmo cliente unidos", detail: null };
    default:
      if (/cart|checkout/.test(event.event_type)) return { at, title: "Mexeu no carrinho", detail: page };
      if (/click/.test(event.event_type)) return { at, title: "Clicou", detail: page ?? event.title };
      return null;
  }
}

export function describeVisitorOrigin(row: Pick<SiteVisitorRow, "utm_source" | "utm_medium" | "referrer">) {
  if (row.utm_source) return [row.utm_source, row.utm_medium].filter(Boolean).join(" / ");
  if (!row.referrer) return "Acesso direto";
  try {
    const host = new URL(row.referrer).hostname.replace(/^www\./, "");
    if (/google\./.test(host)) return "Google (orgânico)";
    if (/instagram\./.test(host)) return "Instagram";
    if (/facebook\.|fb\./.test(host)) return "Facebook";
    if (/whatsapp|wa\.me/.test(host)) return "WhatsApp";
    return host;
  } catch {
    return "Acesso direto";
  }
}
