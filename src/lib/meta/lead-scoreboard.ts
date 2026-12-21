/** Pure scoreboard math for the lead file (no server imports, tested directly). */
export type JourneyEvent = {
  lead_id: string | null; event_type: string; occurred_at: string; confidence: "confirmada" | "estimada" | "desconhecida";
  meta_campaign_id?: string | null; meta_adset_id?: string | null; meta_ad_id?: string | null; value_minor?: number | null;
};
export type ScoreRow = {
  campaignId: string; name: string; spend: number; leads: number; confirmed: number; estimated: number; qualified: number; sales: number; revenue: number;
  costPerLead: number | null; costPerQualified: number | null; costPerSale: number | null; roas: number | null;
};

/** "2.324,11", "602,96", "1061.87" and "4050000.00" → minor units. */
export function parseMoney(raw: unknown) {
  const text = String(raw ?? "").replace(/[^\d.,-]/g, "");
  const normalized = text.includes(",") ? text.replace(/\./g, "").replace(",", ".") : text;
  const value = Math.round(Number(normalized) * 100);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Minimum data before ranking: enough sales, or enough leads with some qualified. */
export const minimums = { sales: 3, leads: 10, qualified: 3 };
const rank = { confirmada: 0, estimada: 1, desconhecida: 2 } as const;

/**
 * Each lead counts once, for the campaign of its best origin (confirmed before estimated, then the first touch).
 * Qualification and sales follow the lead to that campaign. Leads and sales count when they happened in the period.
 */
export function scoreCampaigns(events: JourneyEvent[], spend: Map<string, { name: string; spend: number }>, sinceIso: string) {
  const origin = new Map<string, JourneyEvent>();
  for (const e of events) {
    if (e.event_type !== "ad_touch" || !e.lead_id || !e.meta_campaign_id) continue;
    const current = origin.get(e.lead_id);
    if (!current || rank[e.confidence] < rank[current.confidence] || (rank[e.confidence] === rank[current.confidence] && e.occurred_at < current.occurred_at)) origin.set(e.lead_id, e);
  }
  const rows = new Map<string, ScoreRow>();
  const row = (id: string) => {
    if (!rows.has(id)) rows.set(id, { campaignId: id, name: spend.get(id)?.name ?? id, spend: spend.get(id)?.spend ?? 0, leads: 0, confirmed: 0, estimated: 0, qualified: 0, sales: 0, revenue: 0,
      costPerLead: null, costPerQualified: null, costPerSale: null, roas: null });
    return rows.get(id)!;
  };
  for (const id of spend.keys()) row(id);
  for (const [, o] of origin) {
    if (o.occurred_at < sinceIso) continue;
    const r = row(o.meta_campaign_id!);
    r.leads++; if (o.confidence === "confirmada") r.confirmed++; else r.estimated++;
  }
  const qualifiedLeads = new Set<string>();
  for (const e of events) {
    if (!e.lead_id || !origin.has(e.lead_id)) continue;
    const r = row(origin.get(e.lead_id)!.meta_campaign_id!);
    if (e.event_type === "qualified" && !qualifiedLeads.has(e.lead_id) && origin.get(e.lead_id)!.occurred_at >= sinceIso) { qualifiedLeads.add(e.lead_id); r.qualified++; }
    if (e.event_type === "sale" && e.occurred_at >= sinceIso) { r.sales++; r.revenue += (e.value_minor ?? 0) / 100; }
  }
  const per = (spent: number, n: number) => n > 0 && spent > 0 ? Math.round((spent / n) * 100) / 100 : null;
  const list = [...rows.values()].map(r => ({ ...r, costPerLead: per(r.spend, r.leads), costPerQualified: per(r.spend, r.qualified), costPerSale: per(r.spend, r.sales),
    roas: r.spend > 0 && r.revenue > 0 ? Math.round((r.revenue / r.spend) * 100) / 100 : null }))
    .filter(r => r.spend > 0 || r.leads > 0 || r.sales > 0).sort((a, b) => b.spend - a.spend || b.leads - a.leads);
  return { rows: list, recommendations: recommend(list), alerts: alerts(list) };
}

/** Recommends by sales, not by the cheapest lead; says when data is still short. */
export function recommend(rows: ScoreRow[]) {
  const tips: string[] = [];
  const bySale = rows.filter(r => r.sales >= minimums.sales && r.costPerSale !== null).sort((a, b) => a.costPerSale! - b.costPerSale!);
  const byQualified = rows.filter(r => r.leads >= minimums.leads && r.qualified >= minimums.qualified && r.costPerQualified !== null).sort((a, b) => a.costPerQualified! - b.costPerQualified!);
  if (bySale.length) {
    tips.push(`"${bySale[0].name}" vende pelo menor custo (${money(bySale[0].costPerSale!)} por venda). É a candidata a receber mais verba.`);
    const cheapLead = [...rows].filter(r => r.costPerLead !== null && r.leads >= minimums.leads).sort((a, b) => a.costPerLead! - b.costPerLead!)[0];
    if (cheapLead && cheapLead.campaignId !== bySale[0].campaignId && cheapLead.sales < minimums.sales)
      tips.push(`"${cheapLead.name}" traz o lead mais barato, mas quase não vende. Lead barato não é lead bom: não aumente a verba dela por isso.`);
  } else if (byQualified.length) {
    tips.push(`Ainda não há vendas suficientes para comparar. Pelo custo por lead qualificado, "${byQualified[0].name}" está melhor (${money(byQualified[0].costPerQualified!)}).`);
  } else if (rows.length) {
    tips.push(`Dados ainda curtos para recomendar: o gestor espera ${minimums.sales} vendas, ou ${minimums.leads} leads com ${minimums.qualified} qualificados, por campanha.`);
  }
  return tips.slice(0, 5);
}
const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export type Alert = { level: "warning" | "danger"; campaignId: string; text: string };
/** Funnel alerts: money without leads, leads that never qualify, qualified leads that never buy. */
export function alerts(rows: ScoreRow[]): Alert[] {
  const withLeads = rows.filter(r => r.leads > 0 && r.spend > 0);
  const typical = withLeads.length ? withLeads.reduce((n, r) => n + r.spend, 0) / withLeads.reduce((n, r) => n + r.leads, 0) : null;
  const out: Alert[] = [];
  for (const r of rows) {
    const limit = Math.max(50, typical ? typical * 3 : 50);
    if (r.spend >= limit && r.leads === 0) out.push({ level: "danger", campaignId: r.campaignId, text: `"${r.name}" gastou ${money(r.spend)} sem nenhum lead. Confira destino, público e criativo, ou pause.` });
    else if (r.leads >= minimums.leads && r.qualified === 0) out.push({ level: "warning", campaignId: r.campaignId, text: `"${r.name}" trouxe ${r.leads} leads e nenhum qualificado. O público ou a promessa do anúncio pode estar atraindo a pessoa errada.` });
    else if (r.qualified >= minimums.leads && r.sales === 0) out.push({ level: "warning", campaignId: r.campaignId, text: `"${r.name}" tem ${r.qualified} leads qualificados e nenhuma venda. Vale revisar o atendimento, o preço ou a oferta.` });
  }
  return out;
}
