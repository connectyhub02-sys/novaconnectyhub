/** Change history of the ad account ("Histórico de atividades" in Meta), from the panel's audit log. Pure. */
const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const levelWord: Record<string, string> = { campaign: "Campanha", adset: "Conjunto", ad: "Anúncio" };
const actionWord: Record<string, string> = {
  rename: "renomeado", pause: "pausado", activate: "ativado", archive: "arquivado", duplicate: "duplicado", budget: "orçamento alterado",
  schedule: "término alterado", audience: "público alterado", texts: "textos alterados", dayparting: "dias e horários alterados", limits: "gasto mínimo e máximo alterado", roas: "retorno mínimo alterado", boost: "com aumento de orçamento programado", publish: "publicado",
};
const fixed: Record<string, string> = {
  meta_rule_create: "Regra automática criada", meta_rule_enable: "Regra automática ligada", meta_rule_disable: "Regra automática desligada",
  meta_study_create: "Teste A/B criado", meta_recommendation_apply: "Recomendação da Meta aplicada", meta_catalog_sync: "Produtos enviados ao catálogo",
  meta_catalog_campaign: "Campanha de catálogo criada", meta_campaign_publish: "Campanha publicada", meta_report_save: "Relatório salvo", meta_report_archive: "Relatório arquivado",
};
const money = (minor: unknown) => { const n = Number(minor); return Number.isFinite(n) && n > 0 ? (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : null; };
export type HistoryEntry = { id: string; at: string; actor: string; title: string; detail: string | null; itemId: string | null; uncertain: boolean };
export function historyEntry(row: { id: string; created_at: string; event_type: string; metadata: unknown }, actor: string): HistoryEntry | null {
  const m = rec(row.metadata), e = row.event_type;
  if (!e.startsWith("meta_")) return null;
  let title = fixed[e];
  const match = /^meta_(campaign|adset|ad)_([a-z]+)$/.exec(e);
  if (!title && match) {
    const word = actionWord[match[2]] ?? match[2];
    title = `${levelWord[match[1]]} ${match[1] === "campaign" && /^[a-z]+ado$/.test(word) ? word.replace(/o$/, "a") : word}`;
  }
  if (!title) return null;
  const before = rec(m.before), after = rec(m.after), change = rec(m.change);
  const parts: string[] = [];
  const name = after.name ?? before.name ?? m.name;
  if (typeof name === "string" && name) parts.push(`"${name}"`);
  if (before.name && after.name && before.name !== after.name) parts.push(`antes "${before.name}"`);
  const budgetBefore = money(before.daily_minor), budgetAfter = money(after.daily_minor);
  if (budgetBefore && budgetAfter && budgetBefore !== budgetAfter) parts.push(`${budgetBefore} → ${budgetAfter} por dia`);
  const changed = money(change.daily_budget) ?? money(change.lifetime_budget);
  if (changed) parts.push(`novo valor ${changed}${change.daily_budget ? " por dia" : " no total"}`);
  if (m.daily_minor && !budgetAfter && !changed) { const d = money(m.daily_minor); if (d) parts.push(`${d} por dia`); }
  if (typeof m.sent === "number") parts.push(`${m.sent} produto(s)`);
  if (typeof m.type === "string") parts.push(m.type.replace(/_/g, " ").toLowerCase());
  if (typeof m.description === "string") parts.push(m.description);
  const itemId = [m.id, m.campaign_id, m.rule_id, m.copy_id].find(v => typeof v === "string" && /^\d{5,30}$/.test(v)) as string | undefined;
  return { id: row.id, at: row.created_at, actor, title, detail: parts.join(" · ") || null, itemId: itemId ?? null, uncertain: m.confirmed === false };
}
