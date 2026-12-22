import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, MetaGraphError, requireMetaScopes, type AdsLeadsContext } from "./ads-leads-context";
import { panelDailyBudgetCap } from "./campaign-control";
import { placementTargeting, type Placements } from "./placements";
import { bidStrategies, objectiveChoices, parseDayparts } from "./ad-structure";
import { mediaReceipt } from "./expanded-ads";
import type { AdDestination } from "./ad-options";
import { parseExtraUrlTags, withUrlTags } from "./ad-options";
import type { ManagerLevel } from "./ads-manager-model";
import { MIN_ROAS, roasFloor, spendLimitFields } from "./ads-planning-model";

/**
 * Changes made from the Ads Manager table on ad sets and ads (campaigns use campaign-control), plus renaming,
 * duplicating and archiving at any level. Everything that can spend asks for the owner's confirmation of the exact
 * amount read from Meta now; every change is audited. Nothing is deleted: archiving keeps the history at Meta.
 */
export type ManagerAction =
  | { action: "preview"; level: ManagerLevel; id: string }
  | { action: "rename"; level: ManagerLevel; id: string; name: string }
  | { action: "pause"; level: ManagerLevel; id: string }
  | { action: "activate"; level: "adset" | "ad"; id: string; approvedDailyMinor: number; approvedLifetimeMinor: number }
  | { action: "archive"; level: ManagerLevel; id: string }
  | { action: "duplicate"; level: ManagerLevel; id: string }
  | { action: "budget"; level: "adset"; id: string; expectedMinor: number; amount: number; kind: "daily" | "lifetime" }
  | { action: "schedule"; level: "adset"; id: string; end: string | null }
  | { action: "audience"; level: "adset"; id: string; ageMin: number; ageMax: number; genders: number[]; placements?: Placements }
  | { action: "texts"; level: "ad"; id: string; message: string; headline: string; urlTags?: string }
  | { action: "dayparting"; level: "adset"; id: string; parts: Record<string, unknown>[] }
  | { action: "media"; level: "ad"; id: string; kind: "image" | "video"; mediaId: string; receipt: string }
  | { action: "delivery"; level: "campaign" | "adset"; id: string; goal?: string; bidStrategy?: string; bidAmount?: number | null }
  | { action: "limits"; level: "adset"; id: string; min: number | null; max: number | null }
  | { action: "roas"; level: "adset"; id: string; minRoas: number | null }
  | { action: "frequency"; level: "adset"; id: string; intervalDays: number; maxFrequency: number } | { action: "frequency"; level: "adset"; id: string; intervalDays: null; maxFrequency: null };

const fail = (m: string): never => { throw Error(m); };
const graphId = (v: unknown) => typeof v === "string" && /^\d{5,30}$/.test(v) ? v : fail("Item inválido.");
const levels = ["campaign", "adset", "ad"] as const;
export function parseManagerAction(raw: unknown): ManagerAction {
  const b = metaRecord(raw), level = levels.find(l => l === b.level) ?? fail("Nível inválido."), id = graphId(b.id);
  const confirmed = () => { if (b.confirm !== true) fail("Confirme a mudança antes de continuar."); };
  switch (b.action) {
    case "preview": case "pause": case "duplicate": return { action: b.action, level, id };
    case "archive": confirmed(); return { action: "archive", level, id };
    case "rename": {
      const name = typeof b.name === "string" ? b.name.trim() : "";
      if (name.length < 2 || name.length > 200) fail("Use um nome de 2 a 200 letras.");
      return { action: "rename", level, id, name };
    }
    case "activate": {
      if (level === "campaign") fail("Ative campanhas pelo botão da campanha.");
      confirmed();
      if (!Number.isInteger(b.approvedDailyMinor) || !Number.isInteger(b.approvedLifetimeMinor)) fail("Confira o gasto aprovado.");
      return { action: "activate", level: level as "adset" | "ad", id, approvedDailyMinor: Number(b.approvedDailyMinor), approvedLifetimeMinor: Number(b.approvedLifetimeMinor) };
    }
    case "budget": {
      if (level !== "adset") fail("Mude o orçamento da campanha pelo botão da campanha.");
      confirmed();
      const amount = Number(b.amount), kind = b.kind === "lifetime" ? "lifetime" : "daily";
      const max = kind === "daily" ? panelDailyBudgetCap : panelDailyBudgetCap * 90;
      if (!Number.isFinite(amount) || amount < 1 || amount > max || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) fail(`Informe um valor entre 1 e ${max.toLocaleString("pt-BR")}, com até duas casas decimais.`);
      if (!Number.isInteger(b.expectedMinor)) fail("Atualize a tabela antes de mudar o orçamento.");
      return { action: "budget", level: "adset", id, amount, kind, expectedMinor: Number(b.expectedMinor) };
    }
    case "schedule": {
      if (level !== "adset") fail("As datas ficam no conjunto de anúncios.");
      confirmed();
      if (b.end === null || b.end === "") return { action: "schedule", level: "adset", id, end: null };
      const end = Date.parse(String(b.end));
      if (!Number.isFinite(end) || end < Date.now() + 3600000) fail("Escolha um fim pelo menos 1 hora à frente.");
      return { action: "schedule", level: "adset", id, end: new Date(end).toISOString() };
    }
    case "audience": {
      if (level !== "adset") fail("O público fica no conjunto de anúncios.");
      confirmed();
      const ageMin = Number(b.ageMin), ageMax = Number(b.ageMax);
      if (!Number.isInteger(ageMin) || !Number.isInteger(ageMax) || ageMin < 18 || ageMax > 65 || ageMin > ageMax) fail("Idade de 18 a 65+.");
      const genders = (Array.isArray(b.genders) ? b.genders : []).map(Number).filter(g => g === 1 || g === 2);
      const placements = b.placements === undefined ? undefined : metaRecord(b.placements) as unknown as Placements;
      if (placements) placementTargeting(placements, fail);
      return { action: "audience", level: "adset", id, ageMin, ageMax, genders: [...new Set(genders)], placements };
    }
    case "texts": {
      if (level !== "ad") fail("Os textos ficam no anúncio.");
      confirmed();
      const message = typeof b.message === "string" ? b.message.trim() : "", headline = typeof b.headline === "string" ? b.headline.trim() : "";
      if (message.length < 10 || message.length > 2200 || headline.length > 120) fail("Texto de 10 a 2.200 letras e título até 120.");
      return { action: "texts", level: "ad", id, message, headline, ...(b.urlTags !== undefined ? { urlTags: parseExtraUrlTags(b.urlTags) } : {}) };
    }
    case "media": {
      if (level !== "ad") fail("A foto ou o vídeo ficam no anúncio.");
      confirmed();
      const kind = b.kind === "video" ? "video" : "image";
      const mediaId = typeof b.mediaId === "string" && (kind === "video" ? /^\d{5,30}$/ : /^[a-f0-9]{16,64}$/i).test(b.mediaId) ? b.mediaId : fail("Envie a mídia antes de trocar.");
      return { action: "media", level: "ad", id, kind, mediaId, receipt: typeof b.receipt === "string" ? b.receipt : "" };
    }
    case "delivery": {
      if (level === "ad") fail("A meta e o lance ficam no conjunto (ou na campanha, se a verba estiver nela).");
      confirmed();
      const goal = b.goal === undefined ? undefined : typeof b.goal === "string" && /^[A-Z_]{3,40}$/.test(b.goal) ? b.goal : fail("Meta de otimização inválida.");
      const bidStrategy = b.bidStrategy === undefined ? undefined : bidStrategies.some(s => s.value === b.bidStrategy) ? String(b.bidStrategy) : fail("Estratégia de lance inválida.");
      const amount = b.bidAmount === undefined || b.bidAmount === null ? null : Number(b.bidAmount);
      if (amount !== null && (!Number.isFinite(amount) || amount < 0.01 || amount > 100000)) fail("Informe o valor do lance em reais.");
      if (bidStrategy && bidStrategy !== "LOWEST_COST_WITHOUT_CAP" && amount === null) fail("Informe o valor do custo-alvo ou do lance máximo.");
      if (!goal && !bidStrategy) fail("Nada para mudar.");
      return { action: "delivery", level: level as "campaign" | "adset", id, goal, bidStrategy, bidAmount: amount };
    }
    case "limits": {
      if (level !== "adset") fail("O gasto mínimo e máximo fica no conjunto de anúncios.");
      confirmed();
      const value = (v: unknown) => v === null || v === undefined || v === "" ? null : Number(v);
      return { action: "limits", level: "adset", id, min: value(b.min), max: value(b.max) };
    }
    case "roas": {
      if (level !== "adset") fail("O retorno mínimo fica no conjunto de anúncios.");
      confirmed();
      if (b.minRoas !== null) roasFloor(b.minRoas);
      return { action: "roas", level: "adset", id, minRoas: b.minRoas === null ? null : Number(b.minRoas) };
    }
    case "frequency": {
      if (level !== "adset") fail("O limite de frequência fica no conjunto de anúncios.");
      confirmed();
      if (b.intervalDays === null) return { action: "frequency", level: "adset", id, intervalDays: null, maxFrequency: null };
      const intervalDays = Number(b.intervalDays), maxFrequency = Number(b.maxFrequency);
      if (!Number.isInteger(intervalDays) || intervalDays < 1 || intervalDays > 90 || !Number.isInteger(maxFrequency) || maxFrequency < 1 || maxFrequency > 90) fail("Use de 1 a 90 vezes em 1 a 90 dias.");
      return { action: "frequency", level: "adset", id, intervalDays, maxFrequency };
    }
    case "dayparting": {
      if (level !== "adset") fail("Os horários ficam no conjunto de anúncios.");
      confirmed();
      return { action: "dayparting", level: "adset", id, parts: parseDayparts(b.parts) ?? [] };
    }
  }
  return fail("Ação inválida.");
}

const minor = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; };
async function owned(ctx: AdsLeadsContext, id: string, fields: string) {
  const o = await adsLeadsGraph(ctx, id, { fields: `id,account_id,${fields}` }, false);
  if (o.id !== id || String(o.account_id) !== ctx.adAccountId.replace(/^act_/, "")) fail("Item fora da conta de anúncios conectada.");
  return o;
}
/** What turning on an ad set or ad can spend: the budget that would deliver it, read from Meta now. */
async function spendOf(ctx: AdsLeadsContext, level: "adset" | "ad", id: string) {
  const adsetId = level === "adset" ? id : String((await owned(ctx, id, "adset_id")).adset_id);
  const set = await owned(ctx, adsetId, "status,daily_budget,lifetime_budget,campaign_id");
  const campaign = await owned(ctx, String(set.campaign_id), "status,daily_budget,lifetime_budget");
  const dailyMinor = minor(campaign.daily_budget) || minor(set.daily_budget);
  const lifetimeMinor = minor(campaign.lifetime_budget) || minor(set.lifetime_budget);
  return { dailyMinor, lifetimeMinor, campaignActive: campaign.status === "ACTIVE", adsetActive: set.status === "ACTIVE", campaignBudget: Boolean(minor(campaign.daily_budget) || minor(campaign.lifetime_budget)) };
}

export async function runManagerAction(client: SupabaseClient, organizationId: string, actorId: string, input: ManagerAction) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (input.action === "preview") {
    const o = await owned(ctx, input.id, input.level === "ad" ? "name,status,creative{object_story_spec}" : "name,status,daily_budget,lifetime_budget,end_time,targeting");
    return { item: { id: input.id, name: String(o.name ?? ""), status: String(o.status ?? "") }, spend: input.level === "campaign" ? null : await spendOf(ctx, input.level, input.id) };
  }
  requireMetaScopes(ctx, ["ads_management"]);
  const before = await owned(ctx, input.id, "name,status");
  let write: Record<string, string> = {}, target = input.id, result: Record<string, unknown> = {};
  switch (input.action) {
    case "rename": write = { name: input.name }; break;
    case "pause": write = { status: "PAUSED" }; break;
    case "archive": write = { status: "ARCHIVED" }; break;
    case "activate": {
      const account = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "account_status" }, false);
      if (Number(account.account_status) !== 1) fail("A conta de anúncios não está ativa na Meta. Regularize o pagamento antes de ativar.");
      const spend = await spendOf(ctx, input.level, input.id);
      if (!spend.dailyMinor && !spend.lifetimeMinor) fail("Sem orçamento definido. Defina o orçamento antes de ativar.");
      if (spend.dailyMinor !== input.approvedDailyMinor || spend.lifetimeMinor !== input.approvedLifetimeMinor) fail("O orçamento mudou desde a sua confirmação. Confira e confirme de novo.");
      write = { status: "ACTIVE" }; break;
    }
    case "budget": {
      const set = await owned(ctx, input.id, "daily_budget,lifetime_budget");
      const current = input.kind === "daily" ? minor(set.daily_budget) : minor(set.lifetime_budget);
      if (!current) fail(input.kind === "daily" ? "Este conjunto não usa orçamento diário (o orçamento está na campanha ou é do período)." : "Este conjunto não usa orçamento do período.");
      if (current !== input.expectedMinor) fail("O orçamento mudou desde que a tabela foi carregada. Atualize e confirme de novo.");
      write = { [input.kind === "daily" ? "daily_budget" : "lifetime_budget"]: String(Math.round(input.amount * 100)) }; break;
    }
    case "schedule": write = { end_time: input.end ?? "0" }; break;
    case "media": {
      // Meta does not edit a creative: a new one with the same texts and the new media replaces it (back to review).
      if (mediaReceipt(ctx.config.appSecret, organizationId, ctx.adAccountId, input.kind, input.mediaId) !== input.receipt) fail("Use a mídia enviada por esta empresa a esta conta.");
      const ad = await owned(ctx, input.id, "creative{object_story_spec,asset_feed_spec,url_tags}");
      const creative = metaRecord(ad.creative), spec = metaRecord(creative.object_story_spec);
      const link = metaRecord(spec.link_data), video = metaRecord(spec.video_data);
      if (!spec.page_id || creative.asset_feed_spec || link.child_attachments) fail("Este anúncio usa um formato (carrossel ou textos dinâmicos) que só troca a mídia no Gerenciador da Meta.");
      if (!spec.link_data && !spec.video_data) fail("Este anúncio usa um formato que só pode ser editado no Gerenciador da Meta.");
      const cta = metaRecord(link.call_to_action ?? video.call_to_action), ctaValue = metaRecord(cta.value);
      const message = String(link.message ?? video.message ?? ""), title = String(link.name ?? video.title ?? ""), description = String(link.description ?? video.link_description ?? "");
      const next: Record<string, unknown> = { ...spec };
      delete next.link_data; delete next.video_data;
      if (input.kind === "image") {
        const target = String(link.link || ctaValue.link || (ctaValue.lead_gen_form_id ? "http://fb.me/" : ""));
        if (!target) fail("Não achei o destino deste anúncio. Troque a mídia no Gerenciador da Meta.");
        next.link_data = { message, link: target, image_hash: input.mediaId, ...(title ? { name: title } : {}), ...(description ? { description } : {}), ...(cta.type ? { call_to_action: cta } : {}) };
      } else {
        const v = await adsLeadsGraph(ctx, input.mediaId, { fields: "status,thumbnails" }, false);
        const thumbs = metaRecord(v.thumbnails).data, cover = Array.isArray(thumbs) ? String(metaRecord(thumbs[0]).uri || "") : "";
        if (metaRecord(v.status).video_status !== "ready" || !/^https:\/\//.test(cover)) fail("A Meta ainda está processando o vídeo. Aguarde um minuto e tente de novo.");
        const callToAction = cta.type ? { ...cta, value: { ...ctaValue, ...(link.link && !ctaValue.link && !ctaValue.lead_gen_form_id ? { link: link.link } : {}) } } : undefined;
        next.video_data = { video_id: input.mediaId, image_url: cover, message, ...(title ? { title } : {}), ...(description ? { link_description: description } : {}), ...(callToAction ? { call_to_action: callToAction } : {}) };
      }
      const made = await adsLeadsGraph(ctx, `${ctx.adAccountId}/adcreatives`, { name: `${before.name} · mídia ${new Date().toISOString().slice(0, 10)}`, object_story_spec: JSON.stringify(next),
        ...(typeof creative.url_tags === "string" ? { url_tags: creative.url_tags } : {}) }, false, "POST");
      write = { creative: JSON.stringify({ creative_id: String(made.id) }) }; result = { creativeId: String(made.id) }; break;
    }
    case "delivery": {
      const fields = input.level === "adset" ? "optimization_goal,bid_strategy,destination_type,daily_budget,lifetime_budget,campaign{objective,daily_budget,lifetime_budget}" : "objective,daily_budget,lifetime_budget";
      const o = await owned(ctx, input.id, fields), campaign = input.level === "adset" ? metaRecord(o.campaign) : o;
      const campaignBudget = Boolean(minor(campaign.daily_budget) || minor(campaign.lifetime_budget));
      if (input.bidStrategy && (input.level === "adset") === campaignBudget) fail(campaignBudget ? "A verba está na campanha: mude o lance pela campanha." : "A verba está nos conjuntos: mude o lance em cada conjunto.");
      if (input.goal) {
        if (input.level !== "adset") fail("A meta de otimização fica no conjunto.");
        const destination = ({ WEBSITE: "WEBSITE", WHATSAPP: "WHATSAPP", ON_AD: "LEAD_FORM", MESSENGER: "MESSENGER", INSTAGRAM_DIRECT: "INSTAGRAM_DIRECT", PHONE_CALL: "PHONE_CALL" } as Record<string, AdDestination>)[String(o.destination_type ?? "")] ?? "WEBSITE";
        const choice = objectiveChoices[destination].find(c => c.objective === campaign.objective);
        const current = choice?.goals.find(g => g.value === o.optimization_goal);
        if (!choice || current?.pixelEvent) fail("A meta deste conjunto só muda no Gerenciador da Meta.");
        if (!choice!.goals.some(g => g.value === input.goal && !g.pixelEvent)) fail("Esta meta não combina com o objetivo da campanha.");
        write.optimization_goal = input.goal!;
      }
      if (input.bidStrategy) {
        write.bid_strategy = input.bidStrategy;
        if (input.bidStrategy !== "LOWEST_COST_WITHOUT_CAP") write.bid_amount = String(Math.round(Number(input.bidAmount) * 100));
      }
      break;
    }
    case "limits": {
      const set = await owned(ctx, input.id, "campaign{daily_budget,lifetime_budget}"), campaign = metaRecord(set.campaign);
      write = spendLimitFields({ dailyMinor: minor(campaign.daily_budget), lifetimeMinor: minor(campaign.lifetime_budget) }, input.min, input.max, true); break;
    }
    case "roas": {
      const set = await owned(ctx, input.id, "optimization_goal,campaign{daily_budget,lifetime_budget,bid_strategy}"), campaign = metaRecord(set.campaign);
      if (set.optimization_goal !== "VALUE") fail("O retorno mínimo vale só para conjuntos com a meta de maior valor em compras.");
      if (minor(campaign.daily_budget) || minor(campaign.lifetime_budget)) {
        // The strategy belongs to the campaign here; only the value of this ad set changes.
        if (campaign.bid_strategy !== MIN_ROAS) fail("A verba está na campanha, que não usa retorno mínimo. Crie a campanha com esse lance.");
        if (input.minRoas === null) fail("Esta campanha exige um retorno mínimo em cada conjunto.");
        write = { bid_constraints: JSON.stringify({ roas_average_floor: roasFloor(input.minRoas) }) };
      } else write = input.minRoas === null ? { bid_strategy: "LOWEST_COST_WITHOUT_CAP", bid_constraints: "{}" } : { bid_strategy: MIN_ROAS, bid_constraints: JSON.stringify({ roas_average_floor: roasFloor(input.minRoas) }) };
      break;
    }
    case "frequency": {
      // Meta accepts a frequency cap only on reach and ThruPlay ad sets, counting impressions.
      const set = await owned(ctx, input.id, "optimization_goal");
      if (!["REACH", "THRUPLAY"].includes(String(set.optimization_goal))) fail("A Meta só aceita limite de frequência em conjuntos com meta de alcance ou ThruPlay.");
      write = { frequency_control_specs: JSON.stringify(input.intervalDays == null ? [] : [{ event: "IMPRESSIONS", interval_days: input.intervalDays, max_frequency: input.maxFrequency }]) }; break;
    }
    case "dayparting": {
      const set = await owned(ctx, input.id, "lifetime_budget,campaign{lifetime_budget}");
      if (input.parts.length && !(minor(set.lifetime_budget) || minor(metaRecord(set.campaign).lifetime_budget))) fail("A Meta só aceita dias e horários em conjuntos com verba total do período, não diária.");
      write = input.parts.length ? { pacing_type: JSON.stringify(["day_parting"]), adset_schedule: JSON.stringify(input.parts) } : { pacing_type: JSON.stringify(["standard"]), adset_schedule: "[]" }; break;
    }
    case "audience": {
      const set = await owned(ctx, input.id, "targeting");
      const t = { ...metaRecord(set.targeting), age_min: input.ageMin, age_max: input.ageMax } as Record<string, unknown>;
      if (input.genders.length === 1) t.genders = input.genders; else delete t.genders;
      if (input.placements) {
        for (const k of ["publisher_platforms", "facebook_positions", "instagram_positions", "messenger_positions", "audience_network_positions", "device_platforms", "user_os"]) delete t[k];
        Object.assign(t, placementTargeting(input.placements, fail));
      }
      write = { targeting: JSON.stringify(t) }; break;
    }
    case "texts": {
      // Meta does not edit a creative: a new one with the new texts replaces it, and the ad goes back to review.
      const ad = await owned(ctx, input.id, "creative{object_story_spec,asset_feed_spec,url_tags}");
      const creative = metaRecord(ad.creative), spec = metaRecord(creative.object_story_spec);
      if (!spec.page_id || creative.asset_feed_spec) fail("Este anúncio usa um formato que só pode ser editado no Gerenciador da Meta.");
      const next = { ...spec } as Record<string, unknown>;
      if (spec.link_data) next.link_data = { ...metaRecord(spec.link_data), message: input.message, ...(input.headline ? { name: input.headline } : {}) };
      else if (spec.video_data) next.video_data = { ...metaRecord(spec.video_data), message: input.message, ...(input.headline ? { title: input.headline } : {}) };
      else fail("Este anúncio usa um formato que só pode ser editado no Gerenciador da Meta.");
      // Link parameters: the owner's new ones on top of the base that identifies campaign and ad.
      const tags = input.urlTags !== undefined ? withUrlTags(input.urlTags) : typeof creative.url_tags === "string" ? creative.url_tags : null;
      const site = String(metaRecord(spec.link_data).link ?? metaRecord(metaRecord(metaRecord(spec.video_data).call_to_action).value).link ?? "");
      if (input.urlTags !== undefined && (!/^https:\/\//.test(site) || /(^https:\/\/)([a-z0-9-]+\.)*(facebook\.com|fb\.me|wa\.me|instagram\.com)\//i.test(site))) fail("Este anúncio não leva a um site: ele não usa parâmetros de URL.");
      const made = await adsLeadsGraph(ctx, `${ctx.adAccountId}/adcreatives`, { name: `${before.name} · textos ${new Date().toISOString().slice(0, 10)}`, object_story_spec: JSON.stringify(next),
        ...(tags ? { url_tags: tags } : {}) }, false, "POST");
      write = { creative: JSON.stringify({ creative_id: String(made.id) }) }; result = { creativeId: String(made.id) }; break;
    }
    case "duplicate": {
      // The copy always starts paused, so duplicating never spends.
      target = `${input.id}/copies`;
      write = { status_option: "PAUSED", ...(input.level === "ad" ? {} : { deep_copy: "true" }) };
      break;
    }
  }
  let uncertain = false, response: Record<string, unknown> = {};
  try { response = await adsLeadsGraph(ctx, target, write, false, "POST"); }
  catch (e) { if (e instanceof MetaGraphError && e.definitive) throw e; uncertain = true; }
  const copyId = input.action === "duplicate" ? String(response.copied_campaign_id ?? response.copied_adset_id ?? response.copied_ad_id ?? "") : "";
  const after = input.action === "duplicate" ? null : await owned(ctx, input.id, "name,status").catch(() => null);
  const confirmed = input.action === "duplicate" ? Boolean(copyId)
    : input.action === "rename" ? after?.name === input.name
    : ["pause", "activate", "archive"].includes(input.action) ? after?.status === write.status : !uncertain;
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: `meta_${input.level}_${input.action}`, target_table: `meta_${input.level}`,
    metadata: { organization_id: organizationId, ad_account_id: ctx.adAccountId, id: input.id, change: write, before: { name: before.name, status: before.status },
      after: after ? { name: after.name, status: after.status } : null, copy_id: copyId || null, confirmed } });
  if (!confirmed) throw Object.assign(Error(uncertain ? "A Meta não confirmou a mudança. Confira no Gerenciador antes de repetir." : "A mudança ainda não aparece na Meta. Atualize em instantes."), { uncertain: true });
  return { ok: true, copyId: copyId || null, ...result };
}
