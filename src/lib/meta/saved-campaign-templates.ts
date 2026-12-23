import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { areaText, templateOf, type CampaignTemplate, type TemplateDestination } from "./campaign-templates";

/** A template that belongs to the company. `rowId` identifies the row; `id` is only for the screen. */
export type OwnTemplate = CampaignTemplate & { rowId: string; source: "manual" | "ai"; updatedAt: string };
type Row = { id: string; config: Record<string, unknown>; source: "manual" | "ai"; updated_at: string };
const columns = "id,config,source,updated_at";
const text = (v: unknown, max: number) => typeof v === "string" ? v.replace(/\u2014/g, ",").trim().slice(0, max) : "";
const number = (v: unknown, min: number, max: number, fallback: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.max(min, Math.min(max, n)) : fallback; };
const contact = ["FULL_NAME", "PHONE", "EMAIL", "CITY"] as const;

/** Validates what the panel, Max or the AI sends and completes what the campaign needs. Throws a plain-words error. */
export function cleanCampaignTemplate(raw: Record<string, unknown>): CampaignTemplate {
  const destination = (["STORE", "WHATSAPP", "LEAD_FORM"].includes(String(raw.destination)) ? raw.destination : "WHATSAPP") as TemplateDestination;
  const name = text(raw.name, 80), message = text(raw.message, 600), headline = text(raw.headline, 40);
  if (name.length < 2) throw Error("Dê um nome ao modelo.");
  if (message.length < 10) throw Error("Escreva o texto do anúncio (pelo menos 10 letras).");
  if (headline.length < 2) throw Error("Escreva o título do anúncio.");
  const housing = raw.category === "HOUSING", scope = raw.scope === "country" ? "country" as const : "local" as const;
  const radiusKm = number(raw.radiusKm, housing ? 25 : 1, 80, housing ? 25 : 10);
  const how = (Array.isArray(raw.how) ? raw.how : []).map(s => text(s, 160)).filter(Boolean).slice(0, 5);
  const custom = (Array.isArray(raw.custom) ? raw.custom : []).slice(0, 6).map(c => { const q = (c ?? {}) as Record<string, unknown>;
    return { label: text(q.label, 80), options: (Array.isArray(q.options) ? q.options : []).map(o => text(o, 60)).filter(Boolean).slice(0, 10) }; }).filter(c => c.label);
  const questions = contact.filter(q => Array.isArray(raw.questions) && raw.questions.includes(q));
  const ageMin = housing ? undefined : number(raw.ageMin, 18, 65, 18), ageMax = housing ? undefined : number(raw.ageMax, 18, 65, 65);
  if (ageMin && ageMax && ageMin > ageMax) throw Error("A idade mínima precisa ser menor que a máxima.");
  const objective = destination === "STORE" && ["OUTCOME_SALES", "OUTCOME_TRAFFIC", "OUTCOME_AWARENESS"].includes(String(raw.objective)) ? String(raw.objective) : undefined;
  return templateOf(destination, {
    id: "own", name, message, headline, why: text(raw.why, 300) || "Modelo da sua empresa.", bestFor: text(raw.bestFor, 160) || undefined,
    ...(objective ? { objective, cta: objective === "OUTCOME_SALES" ? "SHOP_NOW" : "LEARN_MORE" } : {}),
    budget: number(raw.budget, 6, 1000, 25), days: number(raw.days, 3, 90, 14), ageMin, ageMax, scope, radiusKm, area: areaText(scope, radiusKm),
    ...(housing ? { category: "HOUSING" as const } : {}), ...(how.length ? { how } : {}), again: raw.again === true, offer: raw.offer === true,
    format: raw.format === "video" || raw.format === "carousel" ? raw.format : destination === "STORE" && raw.format !== "image" ? "carousel" : "image",
    budgetMode: raw.budgetMode === "CAMPAIGN" ? "CAMPAIGN" : "ADSET", ...(text(raw.audienceHint, 300) ? { audienceHint: text(raw.audienceHint, 300) } : {}),
    ...(destination === "LEAD_FORM" ? { questions: questions.includes("PHONE") ? questions : ["FULL_NAME" as const, "PHONE" as const], custom, higherIntent: raw.higherIntent === true,
      afterAction: raw.afterAction === "team" || raw.afterAction === "site" ? raw.afterAction : "whatsapp" as const } : {}),
  });
}
const read = (row: Row): OwnTemplate => ({ ...cleanCampaignTemplate(row.config), id: `own_${row.id.replace(/-/g, "")}`, rowId: row.id, source: row.source, updatedAt: row.updated_at });

export async function listCampaignTemplates(client: SupabaseClient, org: string) {
  const { data, error } = await client.from("meta_campaign_templates").select(columns).eq("organization_id", org).is("archived_at", null).order("updated_at", { ascending: false }).limit(100);
  if (error) throw Error("Não foi possível ler os modelos da empresa.");
  return ((data ?? []) as Row[]).flatMap(r => { try { return [read(r)]; } catch { return []; } });
}
/** Creates or edits; an edit keeps the previous version inside the row. */
export async function saveCampaignTemplate(client: SupabaseClient, org: string, userId: string | null, raw: Record<string, unknown>, source: "manual" | "ai" = "manual") {
  const { id: _screenId, ...config } = cleanCampaignTemplate(raw);
  void _screenId;
  const id = typeof raw.rowId === "string" && /^[0-9a-f-]{36}$/.test(raw.rowId) ? raw.rowId : null;
  if (!id) {
    const { data, error } = await client.from("meta_campaign_templates").insert({ organization_id: org, created_by: userId, name: config.name, config, source }).select(columns).single();
    if (error) throw Error("Não foi possível salvar o modelo.");
    return read(data as Row);
  }
  const current = await client.from("meta_campaign_templates").select("config,updated_at,previous_versions").eq("organization_id", org).eq("id", id).is("archived_at", null).maybeSingle();
  if (current.error || !current.data) throw Error("Modelo não encontrado.");
  const before = { config: current.data.config, updated_at: current.data.updated_at }, versions = Array.isArray(current.data.previous_versions) ? current.data.previous_versions : [];
  const { data, error } = await client.from("meta_campaign_templates").update({ name: config.name, config, previous_versions: [...versions, before].slice(-20), updated_at: new Date().toISOString() })
    .eq("organization_id", org).eq("id", id).select(columns).single();
  if (error) throw Error("Não foi possível salvar o modelo.");
  return read(data as Row);
}
export async function archiveCampaignTemplate(client: SupabaseClient, org: string, id: string) {
  const { error } = await client.from("meta_campaign_templates").update({ archived_at: new Date().toISOString() }).eq("organization_id", org).eq("id", id).is("archived_at", null);
  if (error) throw Error("Não foi possível arquivar o modelo.");
}
