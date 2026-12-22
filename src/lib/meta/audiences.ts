import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, metaRecord, MetaGraphError } from "./ads-leads-context";
import { pixelConfiguration } from "./pixel-conversions";
import { formRule, videoRule } from "./ads-planning-model";
import { listLeadForms } from "./lead-ads";

type Ctx = Parameters<typeof adsLeadsGraph>[0] & { adAccountId: string; pageId: string; instagramId?: string | null };
type Data = Record<string, unknown>;
const sha = (v: string) => createHash("sha256").update(v).digest("hex");
const day = 86400;

/** Phone in E.164 digits (Brazilian numbers without country code get 55) and lowercase e-mail, then SHA-256. */
export function hashContact(phone: unknown, email: unknown) {
  let p = String(phone ?? "").replace(/\D/g, "");
  if (p.length === 10 || p.length === 11) p = "55" + p;
  const e = String(email ?? "").trim().toLowerCase();
  return [/^\d{12,15}$/.test(p) ? sha(p) : "", /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? sha(e) : ""];
}

export const crmSegments = { all: "Todos os contatos", qualified: "Qualificados", buyers: "Compradores", lost: "Perdidos" } as const;
type Segment = keyof typeof crmSegments;

async function crmContacts(client: SupabaseClient, org: string, segment: Segment) {
  let query = client.from("leads").select("id,phone_number,status,metadata").eq("organization_id", org).neq("status", "archived").limit(50000);
  if (segment === "qualified") query = query.in("status", ["qualified", "won"]);
  if (segment === "lost") query = query.eq("status", "lost");
  const leads = await query;
  if (leads.error) throw Error("Não foi possível ler os contatos do CRM.");
  let rows = leads.data ?? [];
  if (segment === "buyers") {
    const paid = await client.from("sales_catalog_orders").select("lead_id").eq("organization_id", org).eq("payment_status", "confirmed").not("lead_id", "is", null).limit(50000);
    const ids = new Set((paid.data ?? []).map(o => String(o.lead_id)));
    rows = rows.filter(l => ids.has(String(l.id)) || l.status === "won");
  }
  // People who asked not to be contacted stay out of advertising lists too.
  return rows.filter(l => { const m = metaRecord(l.metadata); return m.whatsapp_opt_out !== true && !metaRecord(m.opt_out).requested_at; })
    .map(l => { const m = metaRecord(l.metadata); return hashContact(l.phone_number ?? m.phone, m.email); }).filter(([p, e]) => p || e);
}

/**
 * Creates a saved audience in the ad account: CRM list (hashed), store visitors (Pixel), people who engaged with
 * the Instagram or Facebook, or a lookalike of another audience.
 */
export async function createAudience(client: SupabaseClient, org: string, ctx: Ctx, b: Data) {
  const name = typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 120) : "";
  if (!name) throw Error("Dê um nome ao público.");
  const kind = String(b.kind ?? "");
  const write = async (args: Record<string, string>) => {
    try {
      const r = await adsLeadsGraph(ctx, `${ctx.adAccountId}/customaudiences`, args, false, "POST");
      if (typeof r.id !== "string" || !/^\d+$/.test(r.id)) throw new MetaGraphError("A Meta não confirmou o público.", true);
      return r.id;
    } catch (e) {
      if (e instanceof MetaGraphError && /terms|termos|tos/i.test(e.message))
        throw new MetaGraphError("A conta de anúncios ainda não aceitou os Termos de Públicos Personalizados da Meta. Aceite em https://business.facebook.com/ads/manage/customaudiences/tos e tente de novo.", true);
      throw e;
    }
  };
  if (kind === "crm") {
    if (b.consent !== true) throw Error("Confirme que estes contatos são clientes ou interessados da sua empresa e podem receber anúncios.");
    const segment = (String(b.segment ?? "all") in crmSegments ? String(b.segment ?? "all") : "all") as Segment;
    const contacts = await crmContacts(client, org, segment);
    if (contacts.length < 20) throw Error(`Há só ${contacts.length} contatos com telefone ou e-mail neste grupo. A Meta precisa de mais para formar um público (o ideal é a partir de 100).`);
    const id = await write({ name, subtype: "CUSTOM", customer_file_source: "USER_PROVIDED_ONLY", description: `CRM ConnectyHub · ${crmSegments[segment]}` });
    let received = 0;
    for (let i = 0; i < contacts.length; i += 10000) {
      const r = await adsLeadsGraph(ctx, `${id}/users`, { payload: JSON.stringify({ schema: ["PHONE", "EMAIL"], data: contacts.slice(i, i + 10000) }) }, false, "POST");
      received += Number(r.num_received) || 0;
    }
    return { id, name, kind, sent: contacts.length, received, note: "A Meta leva algumas horas para cruzar a lista. Telefone e e-mail vão criptografados; nada aparece em texto." };
  }
  if (kind === "file") {
    // A spreadsheet of the company's customers, already normalized and hashed in the browser: plain data never arrives.
    if (b.consent !== true) throw Error("Confirme que estes contatos são clientes ou interessados da sua empresa e podem receber anúncios.");
    const hex = (v: unknown) => typeof v === "string" && /^([a-f0-9]{64})?$/.test(v) ? v : null;
    const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 50000).map(r => Array.isArray(r) && r.length === 2 ? [hex(r[0]), hex(r[1])] : [null, null])
      .filter((r): r is [string, string] => r[0] !== null && r[1] !== null && Boolean(r[0] || r[1]));
    const unique = [...new Map(rows.map(r => [r.join(":"), r])).values()];
    if (unique.length < 20) throw Error(`A planilha tem só ${unique.length} contatos válidos. A Meta precisa de mais para formar um público (o ideal é a partir de 100).`);
    const id = await write({ name, subtype: "CUSTOM", customer_file_source: "USER_PROVIDED_ONLY", description: "Planilha de clientes · ConnectyHub" });
    let received = 0;
    for (let i = 0; i < unique.length; i += 10000) {
      const r = await adsLeadsGraph(ctx, `${id}/users`, { payload: JSON.stringify({ schema: ["PHONE", "EMAIL"], data: unique.slice(i, i + 10000) }) }, false, "POST");
      received += Number(r.num_received) || 0;
    }
    return { id, name, kind, sent: unique.length, received, note: "A Meta leva algumas horas para cruzar a lista. Os contatos foram criptografados no seu navegador; nada saiu em texto." };
  }
  if (kind === "site") {
    const pixel = await pixelConfiguration(client, org);
    if (!pixel?.pixel_id) throw Error("Conecte o Pixel em Medição e pixel antes de criar públicos da loja.");
    const days = Math.max(1, Math.min(180, Math.round(Number(b.days) || 30)));
    const urlPart = typeof b.url_contains === "string" ? b.url_contains.trim().slice(0, 100) : "";
    if (urlPart && !/^[\w\-./%?=&]+$/.test(urlPart)) throw Error("Use só um trecho do endereço, sem espaços (ex.: /produtos/tenis).");
    const event = ["PageView", "ViewContent", "AddToCart", "InitiateCheckout", "Purchase"].includes(String(b.event)) ? String(b.event) : "PageView";
    const rule = { inclusions: { operator: "or", rules: [{ event_sources: [{ id: String(pixel.pixel_id), type: "pixel" }], retention_seconds: days * day,
      filter: { operator: "and", filters: [{ field: "event", operator: "eq", value: event }, ...(urlPart ? [{ field: "url", operator: "i_contains", value: urlPart }] : [])] } }] } };
    return { id: await write({ name, rule: JSON.stringify(rule), prefill: "1" }), name, kind };
  }
  if (kind === "engagement") {
    const instagram = b.source === "instagram";
    const source = instagram ? ctx.instagramId : ctx.pageId;
    if (!source) throw Error(instagram ? "Conecte o Instagram da empresa em Contas conectadas." : "Conecte a Página do Facebook em Contas conectadas.");
    const days = Math.max(1, Math.min(365, Math.round(Number(b.days) || 90)));
    const rule = { inclusions: { operator: "or", rules: [{ event_sources: [{ id: String(source), type: instagram ? "ig_business" : "page" }], retention_seconds: days * day,
      filter: { operator: "and", filters: [{ field: "event", operator: "eq", value: instagram ? "ig_business_profile_all" : "page_engaged" }] } }] } };
    return { id: await write({ name, rule: JSON.stringify(rule), prefill: "1" }), name, kind };
  }
  if (kind === "video") {
    // Meta checks that each video belongs to a Page the advertiser can use; the window is Meta's, read back below.
    const id = await write({ name, subtype: "ENGAGEMENT", rule: JSON.stringify(videoRule(b.video_ids, b.video_event)), prefill: "1" });
    const made = await adsLeadsGraph(ctx, id, { fields: "id,retention_days" }, false).catch(() => ({} as Data));
    const kept = Number(made.retention_days);
    return { id, name, kind, note: `${kept > 0 ? `A Meta guarda quem assistiu nos últimos ${kept} dias. ` : ""}Ela leva algumas horas para formar o público.` };
  }
  if (kind === "form") {
    const own = new Set((await listLeadForms(ctx)).map(f => f.id)), ids = Array.isArray(b.form_ids) ? b.form_ids.map(String) : [];
    if (ids.some(i => !own.has(i))) throw Error("Escolha formulários desta Página.");
    const make = (instagram: boolean) => write({ name, rule: JSON.stringify(formRule(ids, b.form_event, b.days, instagram)), prefill: "1" });
    try { return { id: await make(true), name, kind, note: "A Meta leva algumas horas para formar o público." }; }
    catch (e) {
      if (!(e instanceof MetaGraphError && e.definitive)) throw e;
      return { id: await make(false), name, kind, note: "A Meta leva algumas horas para formar o público. Ele conta só quem abriu o formulário pelo Facebook." };
    }
  }
  if (kind === "lookalike") {
    const origin = String(b.origin_audience_id ?? "");
    if (!/^\d{5,30}$/.test(origin)) throw Error("Escolha o público de origem.");
    const ratio = Math.max(1, Math.min(10, Math.round(Number(b.percent) || 1)));
    const own = await adsLeadsGraph(ctx, origin, { fields: "id,account_id" }, false);
    if (String(own.account_id) !== ctx.adAccountId.replace(/^act_/, "")) throw Error("Público de origem fora da conta de anúncios.");
    return { id: await write({ name, subtype: "LOOKALIKE", origin_audience_id: origin, lookalike_spec: JSON.stringify({ ratio: ratio / 100, country: "BR" }) }), name, kind };
  }
  throw Error("Tipo de público inválido.");
}

export async function listAudiences(ctx: Ctx) {
  const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/customaudiences`, { fields: "id,name,subtype,approximate_count_lower_bound,operation_status,time_created", limit: "200" }, false);
  return (Array.isArray(body.data) ? body.data : []).map(metaRecord).filter(a => /^\d+$/.test(String(a.id)))
    .map(a => ({ id: String(a.id), name: String(a.name ?? a.id), subtype: String(a.subtype ?? ""), size: Number(a.approximate_count_lower_bound) > 0 ? Number(a.approximate_count_lower_bound) : null,
      status: String(metaRecord(a.operation_status).description ?? "") }));
}
