import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Contas conectadas as Max reads them: the whole catalogue, for ConnectyHub and for each client, also what was
 * never set up. Only names, states and dates leave here; the queries never select a token, a key or a secret.
 */
export type State = "conectada" | "aguardando" | "reconectar" | "com erro" | "desconectada" | "nunca configurada" | "em preparação";
type Row = Record<string, unknown> & { organization_id: string };
export type ConnectionRows = Record<"numbers" | "official" | "integrations" | "services" | "links" | "agenda" | "bing" | "social" | "payments" | "pixels", Row[]> & { tiktokAds?: Row[]; tiktokSocial?: Row[] };
type Item = { id: string; name: string; state: State; account?: string; checkedAt?: string; note?: string };

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 160) : undefined);
const record = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {});
const states: Record<string, State> = { connected: "conectada", active: "conectada", ready: "conectada", pending: "aguardando", connecting: "aguardando", qr_pending: "aguardando",
  reconnect: "reconectar", expired: "reconectar", error: "com erro", failed: "com erro" };
const stateOf = (v: unknown): State => states[String(v)] ?? "desconectada";
const never = (id: string, name: string, note?: string): Item => ({ id, name, state: "nunca configurada", ...(note ? { note } : {}) });
const from = (id: string, name: string, row: Row | undefined, more: Partial<Item> = {}): Item => row
  ? { id, name, state: stateOf(row.status), ...more, ...(text(row.last_error) ? { note: text(row.last_error) } : {}) } : never(id, name);

export const googleParts = { merchant: "Google Merchant Center", adsense: "Google AdSense", tagmanager: "Google Tag Manager" } as const;
const links = { drive: "Google Drive", contacts: "Google Contatos", meet: "Google Meet" } as const;
const socials = { youtube: "YouTube", tiktok: "TikTok", threads: "Threads", linkedin: "LinkedIn" } as const;
const payments = { asaas: "Asaas", mercado_pago: "Mercado Pago", pagbank: "PagBank" } as const;

export function companyConnections(organizationId: string, all: ConnectionRows): Item[] {
  const of = (key: keyof ConnectionRows) => (all[key] ?? []).filter(r => r.organization_id === organizationId);
  const numbers = of("numbers").filter(n => n.status !== "archived");
  const meta = of("integrations").find(r => r.provider_id === "meta-ads"), google = of("integrations").find(r => r.provider_id === "google-growth");
  const metaData = record(meta?.metadata), googleData = record(google?.metadata);
  const pages = Array.isArray(metaData.facebook_pages) ? metaData.facebook_pages.map(record) : [];
  const page = pages.find(p => p.id === metaData.selected_facebook_page_id);
  const part = (id: string, name: string, chosen: unknown, missing: string): Item => !google ? never(id, name) : stateOf(google.status) !== "conectada" ? { id, name, state: stateOf(google.status) }
    : chosen ? { id, name, state: "conectada", account: text(chosen) } : { id, name, state: "aguardando", note: missing };
  const official = of("official")[0], bing = of("bing")[0], tiktokAds = of("tiktokAds")[0], tiktokSocial = of("tiktokSocial")[0], agenda = of("agenda"), pixel = of("pixels")[0];
  return [
    ...(numbers.length ? numbers.map(n => ({ id: "whatsapp", name: "WhatsApp", state: stateOf(n.status), account: [text(n.display_name), text(n.phone_number)].filter(Boolean).join(" · ") })) : [never("whatsapp", "WhatsApp")]),
    from("whatsapp_official", "WhatsApp oficial (Meta)", official, { account: [text(official?.verified_name), text(official?.display_phone)].filter(Boolean).join(" · ") || undefined }),
    from("meta", "Facebook, Instagram e Meta Ads", meta, { account: text(page?.name) ?? text(meta?.external_account_label), checkedAt: text(meta?.last_test_at) ?? text(meta?.last_sync_at) }),
    pixel ? { id: "meta_pixel", name: "Pixel da Meta", state: pixel.enabled === false ? "desconectada" : "conectada", account: text(pixel.pixel_name) } : never("meta_pixel", "Pixel da Meta"),
    from("google", "Conta Google", google, { checkedAt: text(google?.last_test_at) ?? text(google?.last_sync_at) }),
    part("google_ads", "Google Ads", googleData.selected_customer_name ?? googleData.selected_customer_id, "Google autorizado; falta escolher a conta de anúncios."),
    part("google_analytics", "Google Analytics", googleData.analytics_property_name ?? googleData.analytics_property_id, "Google autorizado; falta escolher a propriedade."),
    part("google_search", "Google Search Console", googleData.search_console_site_url, "Google autorizado; falta escolher o site."),
    ...Object.entries(googleParts).map(([id, name]): Item => {
      const row = of("services").find(s => s.service === id);
      return row?.account_path ? { id, name, state: "conectada", account: text(record(row.config).accountName) ?? text(row.account_path), checkedAt: text(row.last_run_at) } : row ? { id, name, state: "aguardando", note: "Falta escolher a conta." } : never(id, name);
    }),
    ...Object.entries(links).filter(([id]) => id !== "meet" || of("links").some(l => l.product === id)).map(([id, name]): Item => {
      const row = of("links").find(l => l.product === id);
      return row ? { id: `google_${id}`, name, state: "conectada", account: text(row.account), checkedAt: text(row.linked_at) } : never(`google_${id}`, name);
    }),
    // Only our own operation links a Google calendar: for everyone else it is not something missing.
    ...agenda.map((a): Item => ({ id: "google_agenda", name: "Google Agenda", state: "conectada", account: text(a.account), checkedAt: text(a.connected_at) })),
    ...(tiktokAds ? [tiktokAds.status !== "connected" || tiktokAds.advertiser_id ? from("tiktok_ads", "TikTok Ads", tiktokAds, { account: text(tiktokAds.advertiser_name), checkedAt: text(tiktokAds.connected_at) }) : { id: "tiktok_ads", name: "TikTok Ads", state: "aguardando" as const, note: "TikTok autorizado; falta escolher a conta de anúncios." }] : []),
    ...(tiktokSocial ? [from("tiktok_social", "TikTok: comentários e números", tiktokSocial, { account: text(tiktokSocial.account_name), checkedAt: text(tiktokSocial.connected_at) })] : []),
    from("bing", "Bing Webmaster", bing, { account: text(bing?.site_url), checkedAt: text(bing?.updated_at) }),
    ...Object.entries(socials).map(([id, name]) => {
      const row = of("social").find(s => s.provider === id), accounts = Array.isArray(row?.accounts) ? row.accounts.map(record) : [];
      const chosen = accounts.find(a => a.id === row?.selected_account_id) ?? accounts[0];
      return from(id, name, row, { account: text(chosen?.name) ?? text(chosen?.username), checkedAt: text(row?.checked_at) });
    }),
    ...Object.entries(payments).map(([id, name]) => {
      const row = of("payments").find(p => p.provider === id);
      return from(id, name, row, { account: text(row?.account_label), checkedAt: text(row?.connected_at) });
    }),
  ];
}

const sources: Record<keyof ConnectionRows, [string, string]> = {
  numbers: ["whatsapp_instances", "organization_id,display_name,phone_number,status"],
  official: ["meta_whatsapp_connections", "organization_id,status,display_phone,verified_name"],
  integrations: ["organization_integrations", "organization_id,provider_id,status,external_account_label,last_sync_at,last_test_at,last_error,metadata"],
  services: ["google_service_connections", "organization_id,service,account_path,config,last_run_at"],
  links: ["pilot_google_links", "organization_id,product,account,linked_at"],
  agenda: ["customer_agenda_google_connections", "organization_id,account,connected_at"],
  bing: ["bing_connections", "organization_id,status,site_url,updated_at"],
  social: ["social_connections", "organization_id,provider,status,accounts,selected_account_id,checked_at"],
  payments: ["sales_catalog_payment_integrations", "organization_id,provider,status,account_label,connected_at,last_error"],
  pixels: ["meta_pixel_connections", "organization_id,pixel_name,enabled"],
  tiktokAds: ["tiktok_ads_connections", "organization_id,status,advertiser_id,advertiser_name,connected_at"],
  tiktokSocial: ["tiktok_social_connections", "organization_id,status,account_name,connected_at"],
};

export async function maxConnections(client: SupabaseClient, organizationId?: string) {
  let companies = client.from("organizations").select("id,name,slug,plan_code,status").order("name");
  companies = organizationId ? companies.eq("id", organizationId) : companies.neq("status", "archived").limit(200);
  const { data: list, error } = await companies.returns<{ id: string; name: string; slug: string | null; plan_code: string; status: string }[]>();
  if (error) throw new Error("Contas conectadas indisponíveis.");
  if (!list?.length) return { found: false };
  const failed: string[] = [];
  const pairs = await Promise.all((Object.entries(sources) as [keyof ConnectionRows, [string, string]][]).map(async ([key, [table, columns]]) => {
    const { data, error: failure } = await client.from(table).select(columns).in("organization_id", list.map(o => o.id)).limit(1000);
    if (failure) failed.push(table);
    return [key, failure ? [] : (data ?? [])] as const;
  }));
  const rows = Object.fromEntries(pairs) as unknown as ConnectionRows;
  // A table that did not answer must not read as "never configured".
  const incomplete = failed.length ? { incomplete: true, unavailable: failed } : {};
  // Internal test workspaces are neither the head office nor a client.
  const describe = (o: { id: string; name: string; slug: string | null }) => ({ organizationId: o.id, name: o.name, connectyhub: o.slug === "connectyhub-platform-whatsapp", accounts: companyConnections(o.id, rows) });
  const guide = "Conectar uma conta nova exige o login do dono na tela: abra Contas conectadas e peça o que falta. Aqui não há chaves nem senhas.";
  if (organizationId) return { found: true, ...describe(list[0]), ...incomplete, guide };
  const every = list.filter(o => o.plan_code !== "internal" || o.slug === "connectyhub-platform-whatsapp").map(describe);
  return {
    connectyhub: every.filter(c => c.connectyhub),
    clients: every.filter(c => !c.connectyhub).map(({ organizationId: id, name, accounts }) => ({ organizationId: id, name,
      connected: accounts.filter(a => a.state === "conectada").map(a => a.account ? `${a.name}: ${a.account}` : a.name),
      attention: accounts.filter(a => ["aguardando", "reconectar", "com erro"].includes(a.state)).map(a => `${a.name}: ${a.note ?? a.state}`) })),
    ...incomplete, guide: guide + " Para o catálogo inteiro de um cliente, repita com organizationId.",
  };
}
