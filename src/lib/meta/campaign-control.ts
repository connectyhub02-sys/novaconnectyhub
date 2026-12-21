import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { activateTree, readCampaignTree } from "./campaign-publish";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, MetaGraphError, requireMetaScopes, type AdsLeadsContext } from "./ads-leads-context";

/** Highest daily budget the owner can set from the panel table (account currency, major unit). */
export const panelDailyBudgetCap = 100000;

export type CampaignSpend = {
  id: string; name: string; status: string; currency: string;
  /** Daily budget of the campaign itself (CBO), in minor units, when it has one. */
  campaignDailyMinor: number | null;
  /** Sum of daily budgets of the ad sets that would deliver (ABO), in minor units. */
  adSetDailyMinor: number;
  lifetimeMinor: number;
  /** What the owner approves: the most this campaign can spend per day once active. */
  maxDailyMinor: number;
  /** Saved as a draft: every ad set is paused and is turned on together with the campaign. */
  draft: boolean;
};
export type ControlInput =
  | { action: "preview"; campaignId: string }
  | { action: "pause"; campaignId: string }
  | { action: "activate"; campaignId: string; approvedMaxDailyMinor: number; approvedLifetimeMinor: number; confirm: boolean }
  | { action: "budget"; campaignId: string; expectedDailyMinor: number; dailyBudget: number; confirm: boolean };

const id = (v: unknown) => { if (typeof v !== "string" || !/^\d{5,30}$/.test(v)) throw Error("Campanha inválida."); return v; };
const minor = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; };

export function parseControlInput(raw: unknown): ControlInput {
  const b = metaRecord(raw), campaignId = id(b.campaignId);
  if (b.action === "preview" || b.action === "pause") return { action: b.action, campaignId };
  if (b.action === "activate") {
    if (b.confirm !== true) throw Error("Confirme a ativação e o gasto antes de continuar.");
    if (!Number.isInteger(b.approvedMaxDailyMinor) || !Number.isInteger(b.approvedLifetimeMinor)) throw Error("Confira o gasto aprovado.");
    return { action: "activate", campaignId, approvedMaxDailyMinor: Number(b.approvedMaxDailyMinor), approvedLifetimeMinor: Number(b.approvedLifetimeMinor), confirm: true };
  }
  if (b.action === "budget") {
    if (b.confirm !== true) throw Error("Confirme o novo orçamento antes de continuar.");
    const daily = Number(b.dailyBudget);
    if (!Number.isFinite(daily) || daily < 1 || daily > panelDailyBudgetCap || Math.abs(daily * 100 - Math.round(daily * 100)) > 1e-6) throw Error(`Informe um orçamento diário entre 1 e ${panelDailyBudgetCap}, com até duas casas decimais.`);
    if (!Number.isInteger(b.expectedDailyMinor)) throw Error("Atualize a tabela antes de mudar o orçamento.");
    return { action: "budget", campaignId, expectedDailyMinor: Number(b.expectedDailyMinor), dailyBudget: daily, confirm: true };
  }
  throw Error("Ação inválida.");
}

async function readSpend(ctx: AdsLeadsContext, campaignId: string, currency: string): Promise<CampaignSpend> {
  const c = await adsLeadsGraph(ctx, campaignId, { fields: "id,name,account_id,status,daily_budget,lifetime_budget" }, false);
  if (c.id !== campaignId || String(c.account_id) !== ctx.adAccountId.replace(/^act_/, "")) throw Error("Campanha fora da conta de anúncios conectada.");
  const sets = await adsLeadsGraph(ctx, `${campaignId}/adsets`, { fields: "id,status,daily_budget,lifetime_budget", limit: "100" }, false);
  const all = (Array.isArray(sets.data) ? sets.data : []).map(metaRecord);
  const active = all.filter(s => s.status === "ACTIVE");
  // A draft saved paused has every ad set paused: publishing it turns them on too, so they count.
  const draft = !active.length && c.status !== "ACTIVE";
  const rows = draft ? all.filter(s => s.status === "PAUSED") : active;
  const campaignDaily = minor(c.daily_budget) || null;
  const adSetDaily = rows.reduce((n, s) => n + minor(s.daily_budget), 0);
  const lifetime = minor(c.lifetime_budget) + rows.reduce((n, s) => n + minor(s.lifetime_budget), 0);
  return { id: campaignId, name: String(c.name || campaignId), status: String(c.status || ""), currency,
    campaignDailyMinor: campaignDaily, adSetDailyMinor: adSetDaily, lifetimeMinor: lifetime, maxDailyMinor: campaignDaily ?? adSetDaily, draft };
}

/**
 * Turns a campaign on or off or changes its daily budget, from the panel table.
 * Pausing is always allowed. Activating needs the owner to approve the exact spend the server reads from Meta now;
 * changing the budget needs the owner to confirm the change from the budget he saw. Every change is audited.
 */
export async function controlCampaign(client: SupabaseClient, organizationId: string, actorId: string, input: ControlInput) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (input.action !== "preview") requireMetaScopes(ctx, ["ads_management"]);
  const account = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,currency,account_status" }, false);
  if (account.id !== ctx.adAccountId) throw Error("A Meta não confirmou a conta de anúncios.");
  const currency = typeof account.currency === "string" ? account.currency : "";
  const before = await readSpend(ctx, input.campaignId, currency);
  if (input.action === "preview") return { campaign: before };
  if (input.action === "activate") {
    if (Number(account.account_status) !== 1) throw Error("A conta de anúncios não está ativa na Meta. Regularize o pagamento antes de ativar.");
    if (!before.maxDailyMinor && !before.lifetimeMinor) throw Error("Esta campanha não tem orçamento definido. Defina o orçamento antes de ativar.");
    if (before.maxDailyMinor !== input.approvedMaxDailyMinor || before.lifetimeMinor !== input.approvedLifetimeMinor)
      throw Error("O orçamento mudou desde a sua confirmação. Confira o novo valor e confirme de novo.");
  }
  if (input.action === "budget") {
    if (before.campaignDailyMinor === null) throw Error("O orçamento desta campanha fica nos conjuntos de anúncios. Altere pelo Gerenciador da Meta.");
    if (before.campaignDailyMinor !== input.expectedDailyMinor) throw Error("O orçamento mudou desde que a tabela foi carregada. Atualize e confirme de novo.");
  }
  const args: Record<string, string> = input.action === "pause" ? { status: "PAUSED" } : input.action === "activate" ? { status: "ACTIVE" } : { daily_budget: String(Math.round(input.dailyBudget * 100)) };
  let uncertain = false;
  try {
    if (input.action === "activate" && before.draft) await activateTree(ctx, await readCampaignTree(ctx, input.campaignId));
    else await adsLeadsGraph(ctx, input.campaignId, args, false, "POST");
  }
  catch (e) { if (e instanceof MetaGraphError && e.definitive) throw e; uncertain = true; }
  const after = await readSpend(ctx, input.campaignId, currency).catch(() => null);
  const confirmed = after !== null && (input.action === "budget" ? after.campaignDailyMinor === Math.round(input.dailyBudget * 100) : after.status === args.status);
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: `meta_campaign_${input.action}`, target_table: "meta_campaign",
    metadata: { organization_id: organizationId, ad_account_id: ctx.adAccountId, campaign_id: input.campaignId, currency,
      before: { status: before.status, daily_minor: before.maxDailyMinor, lifetime_minor: before.lifetimeMinor },
      after: after ? { status: after.status, daily_minor: after.maxDailyMinor, lifetime_minor: after.lifetimeMinor } : null, confirmed } });
  if (!confirmed) throw Object.assign(Error(uncertain ? "A Meta não confirmou a mudança. Confira a campanha no Gerenciador antes de repetir." : "A mudança ainda não aparece na Meta. Atualize a tabela em instantes."), { uncertain: true });
  return { campaign: after };
}
