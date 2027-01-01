import "server-only";
import { auditTikTokAds, rows, type TikTokAdsContext } from "./client";
import { campaignSpend, readItems } from "./manager";
import { validId, type Level } from "./model";

const address: Record<Level, { path: string; ids: string }> = { campaign: { path: "campaign", ids: "campaign_ids" }, ad_group: { path: "adgroup", ids: "adgroup_ids" }, ad: { path: "ad", ids: "ad_ids" } };
async function changeStatus(ctx: TikTokAdsContext, level: Level, ids: string[], operation: "ENABLE" | "DISABLE" | "DELETE") {
  const items = await readItems(ctx, level, ids), a = address[level]; if (items.length !== ids.length) throw Error("Um dos itens não existe mais no TikTok. Atualize a lista.");
  for (const smart of [true, false]) {
    const own = items.filter(i => (i.automation === "UPGRADED_SMART_PLUS") === smart).map(i => i.id);
    for (let i = 0; i < own.length; i += 20) await ctx.post(`${smart ? "smart_plus/" : ""}${a.path}/status/update`, { [smart && level === "ad" ? "smart_plus_ad_ids" : a.ids]: own.slice(i, i + 20), operation_status: operation });
  }
  return items;
}
const unique = (ids: string[]) => { const list = [...new Set(ids.map(validId))].slice(0, 100); if (!list.length) throw Error("Escolha pelo menos um item."); return list; };
/** Turning something on can spend: the amount shown to the person must be the one TikTok has now. */
export async function setStatus(ctx: TikTokAdsContext, actorId: string | null, level: Level, ids: string[], status: "ENABLED" | "PAUSED", confirmed: Record<string, number> = {}, reason?: string) {
  const list = unique(ids);
  if (status === "ENABLED" && level !== "ad") {
    const spends = level === "campaign" ? await Promise.all(list.map(id => campaignSpend(ctx, id))) : (await readItems(ctx, level, list)).map(g => ({ id: g.id, name: g.name, daily: g.daily ?? 0, total: g.total ?? 0, ended: g.ended }));
    for (const c of spends) {
      if (c.ended) throw Error(`"${c.name}" já terminou e não pode ser ligada de novo.`);
      if (confirmed[c.id] === undefined || Math.abs(Number(confirmed[c.id]) - (c.daily || c.total)) > 0.001) throw Error(`Confirme a verba de "${c.name}" antes de ativar.`);
    }
  }
  await changeStatus(ctx, level, list, status === "ENABLED" ? "ENABLE" : "DISABLE");
  await auditTikTokAds(ctx, actorId, status === "ENABLED" ? "enable" : "pause", { level, ids: list, ...(reason ? { reason } : {}) }); return { ok: true };
}
export async function removeItems(ctx: TikTokAdsContext, actorId: string, level: Level, ids: string[], agreed: boolean) {
  if (!agreed) throw Error("Confirme a exclusão. No TikTok ela não pode ser desfeita."); const list = unique(ids).slice(0, 20);
  const items = await changeStatus(ctx, level, list, "DELETE"); await auditTikTokAds(ctx, actorId, "remove", { level, ids: list, names: items.map(i => i.name) }); return { ok: true };
}
/** Budget per day of a campaign or of a group that has its own. */
export async function changeBudget(ctx: TikTokAdsContext, actorId: string | null, level: "campaign" | "ad_group", id: string, daily: number, confirmedDaily: number, reason?: string) {
  const value = Math.round(daily * 100) / 100, least = level === "campaign" ? 50 : 20;
  if (!(value > 0) || value > 100000) throw Error("Informe a nova verba por dia."); if (Math.abs(value - confirmedDaily) > 0.001) throw Error("Confirme a nova verba por dia.");
  if (value < least) throw Error(`O TikTok exige pelo menos R$ ${least} por dia ${level === "campaign" ? "na campanha" : "no grupo"}.`);
  const item = (await readItems(ctx, level, [id]))[0]; if (!item) throw Error("Item não encontrado no TikTok.");
  if (!item.daily) throw Error(item.total ? "Este item usa verba total, não por dia. Mude no TikTok." : level === "campaign" ? "A verba desta campanha fica nos grupos de anúncios." : "A verba deste grupo fica na campanha.");
  const smart = item.automation === "UPGRADED_SMART_PLUS";
  if (level === "campaign") await ctx.post(smart ? "smart_plus/campaign/update" : "campaign/update", { campaign_id: item.id, budget: value });
  else await ctx.post(smart ? "smart_plus/adgroup/budget/update" : "adgroup/budget/update", { budget: [{ adgroup_id: item.id, budget: value }] });
  await auditTikTokAds(ctx, actorId, "budget", { level, id: item.id, name: item.name, from: item.daily, to: value, ...(reason ? { reason } : {}) }); return { ok: true };
}
/** Why TikTok refused an ad, in Portuguese when TikTok has it. */
export async function reviewReasons(ctx: TikTokAdsContext, id: string) {
  const ad = (await readItems(ctx, "ad", [id]))[0]; if (!ad) throw Error("Anúncio não encontrado no TikTok.");
  const smart = ad.automation === "UPGRADED_SMART_PLUS", d = smart ? await ctx.get("smart_plus/ad/review_info", { smart_plus_ad_ids: [ad.id], lang: "pt-BR", extra_info_setting: { include_reject_info: true } }) : await ctx.get("ad/review_info", { ad_ids: [ad.id], lang: "pt-BR" });
  const infos = smart ? [...rows(d.smart_plus_ad_review_infos), ...rows(d.material_review_infos)] : Object.values((d.ad_review_map ?? {}) as Record<string, Record<string, unknown>>);
  const list = infos.flatMap(i => rows(i.reject_info)).flatMap(r => [...(Array.isArray(r.reasons) ? r.reasons.map(String) : []), typeof r.suggestion === "string" ? r.suggestion : ""]).map(t => t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600)).filter(Boolean);
  return { name: ad.name, reasons: [...new Set(list)].slice(0, 12) };
}
