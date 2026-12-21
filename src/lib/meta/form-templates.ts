import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { templatesFor, type CampaignTemplate } from "./campaign-templates";

export type FormAfter = "whatsapp" | "site" | "team";
export type FormTemplate = {
  id: string; name: string; intro_headline: string | null; intro_text: string | null;
  questions: ("FULL_NAME" | "PHONE" | "EMAIL" | "CITY")[]; custom_questions: { label: string; options: string[] }[];
  higher_intent: boolean; after_action: FormAfter; after_url: string | null; thank_title: string | null; thank_body: string | null;
  source_template: string | null; updated_at: string;
};
const columns = "id,name,intro_headline,intro_text,questions,custom_questions,higher_intent,after_action,after_url,thank_title,thank_body,source_template,updated_at";
const allowed = ["FULL_NAME", "PHONE", "EMAIL", "CITY"] as const;
const text = (v: unknown, max: number) => { const s = typeof v === "string" ? v.trim().slice(0, max) : ""; return s || null; };

/** Validates what the panel (or Max) sends. Throws a plain-words error. */
export function cleanFormTemplate(raw: Record<string, unknown>) {
  const name = text(raw.name, 80);
  if (!name || name.length < 2) throw Error("Dê um nome ao modelo.");
  const questions = [...new Set(Array.isArray(raw.questions) ? raw.questions.map(String) : [])].filter((q): q is typeof allowed[number] => (allowed as readonly string[]).includes(q));
  if (!questions.length || questions.length > 4) throw Error("Escolha de 1 a 4 dados de contato.");
  const custom = (Array.isArray(raw.custom_questions) ? raw.custom_questions : []).slice(0, 6).map(c => {
    const q = (c ?? {}) as Record<string, unknown>;
    return { label: text(q.label, 80) ?? "", options: (Array.isArray(q.options) ? q.options : []).map(o => text(o, 60)).filter((o): o is string => !!o).slice(0, 10) };
  }).filter(c => c.label);
  const after = raw.after_action === "site" || raw.after_action === "team" ? raw.after_action : "whatsapp";
  const url = text(raw.after_url, 2048);
  if (url && !/^https:\/\/[^\s@]+$/.test(url)) throw Error("O link depois do formulário precisa começar com https://");
  if (after === "site" && !url) throw Error("Informe o link da página que abre depois do formulário.");
  return { name, intro_headline: text(raw.intro_headline, 80), intro_text: text(raw.intro_text, 400), questions, custom_questions: custom,
    higher_intent: raw.higher_intent === true, after_action: after as FormAfter, after_url: url, thank_title: text(raw.thank_title, 60), thank_body: text(raw.thank_body, 300),
    source_template: typeof raw.source_template === "string" && /^[a-z0-9_]{2,40}$/.test(raw.source_template) ? raw.source_template : null };
}

/** Suggested starting points: the lead-form templates of the company's niche. */
export function suggestedForms(activity: string | null) {
  return templatesFor(activity).filter((t): t is CampaignTemplate & { destination: "LEAD_FORM" } => t.destination === "LEAD_FORM").map(t => ({
    source_template: t.id, name: t.name, intro_headline: t.headline, intro_text: t.message, questions: t.questions ?? ["FULL_NAME", "PHONE"],
    custom_questions: t.custom ?? [], higher_intent: t.higherIntent === true, after_action: t.afterAction ?? "whatsapp", how: t.how ?? [], why: t.why,
  }));
}

export async function listFormTemplates(client: SupabaseClient, org: string) {
  const { data, error } = await client.from("meta_lead_form_templates").select(columns).eq("organization_id", org).is("archived_at", null).order("updated_at", { ascending: false }).limit(100);
  if (error) throw Error("Não foi possível ler os modelos de formulário.");
  return (data ?? []) as FormTemplate[];
}

/** Creates or edits; an edit keeps the previous version inside the row. */
export async function saveFormTemplate(client: SupabaseClient, org: string, userId: string | null, raw: Record<string, unknown>) {
  const clean = cleanFormTemplate(raw);
  const id = typeof raw.id === "string" && /^[0-9a-f-]{36}$/.test(raw.id) ? raw.id : null;
  if (!id) {
    const { data, error } = await client.from("meta_lead_form_templates").insert({ organization_id: org, created_by: userId, ...clean }).select(columns).single();
    if (error) throw Error("Não foi possível salvar o modelo.");
    return data as FormTemplate;
  }
  const current = await client.from("meta_lead_form_templates").select(columns + ",previous_versions").eq("organization_id", org).eq("id", id).is("archived_at", null).maybeSingle();
  if (current.error || !current.data) throw Error("Modelo não encontrado.");
  const { previous_versions, ...before } = current.data as unknown as FormTemplate & { previous_versions: unknown[] };
  const { data, error } = await client.from("meta_lead_form_templates").update({ ...clean, previous_versions: [...(previous_versions ?? []), before].slice(-20), updated_at: new Date().toISOString() })
    .eq("organization_id", org).eq("id", id).select(columns).single();
  if (error) throw Error("Não foi possível salvar o modelo.");
  return data as FormTemplate;
}

export async function archiveFormTemplate(client: SupabaseClient, org: string, id: string) {
  const { error } = await client.from("meta_lead_form_templates").update({ archived_at: new Date().toISOString() }).eq("organization_id", org).eq("id", id).is("archived_at", null);
  if (error) throw Error("Não foi possível arquivar o modelo.");
}
