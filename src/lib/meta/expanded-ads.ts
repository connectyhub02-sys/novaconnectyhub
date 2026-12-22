import "server-only";
import { assertWebsitePixel } from "./pixel-conversions";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, metaRecord, MetaGraphError, requireMetaScopes } from "./ads-leads-context";
import { loadInboxContext } from "./inbox-content";
import { setLeadForm } from "./lead-ads";
import { officialConnection } from "./whatsapp-cloud";
import { parseDailyBudget } from "../connectyhub-api/meta-api-policy";
import { CONTENT_NOT_ACCEPTED_MESSAGE, findBlockedPublishingContent } from "@/lib/compliance/product-compliance";
import { buildPublicObjectUrl, loadR2Config } from "@/lib/storage/r2";
import { BASE_URL_TAGS, MAX_TEXT_OPTIONS, ctaAllowed, parseExtraUrlTags, phoneE164, withUrlTags, type AdDestination } from "./ad-options";
import { attributionChoices, type Attribution } from "./ads-rules-model";
import { MIN_ROAS, roasFloor, spendLimitFields } from "./ads-planning-model";
import { enhancementSpec } from "./creative-enhancements";
import { bidStrategies, valueBidStrategies, buildTargeting, defaultObjective, describeStart, findGoal, objectiveChoices, parseDayparts, parseSchedule } from "./ad-structure";
import { pixelConfiguration } from "./pixel-conversions";
import { activateTree, readCampaignTree, treeSpend } from "./campaign-publish";
import { recordCampaign } from "./lead-journey";
import { createAudience, listAudiences } from "./audiences";
import type { ExtendedOperation } from "./expanded-contract";

type Data = Record<string, unknown>;
export const AD_URL_TAGS = BASE_URL_TAGS;
function field(value: unknown, limit = 150) {
  if (typeof value !== "string" || !value.trim() || value.length > limit)
    throw Error("Campo obrigatório vazio ou muito longo.");
  return value.trim();
}
function graphId(value: unknown) {
  if (typeof value !== "string" || !/^\d{5,30}$/.test(value)) throw Error("Identificador Meta inválido.");
  return value;
}
function bid(value: unknown) {
  const v = value === undefined ? "LOWEST_COST_WITHOUT_CAP" : String(value);
  if (![...bidStrategies, ...valueBidStrategies].some(b => b.value === v)) throw Error("Estratégia de lance inválida.");
  return v;
}
function website(value: unknown) {
  const url = new URL(field(value, 2048));
  if (url.protocol !== "https:" || url.username || url.password)
    throw Error("Informe um link HTTPS público.");
  return url.href;
}
export function mediaBytes(mime: unknown, input: unknown) {
  const max = (mime === "video/mp4" ? 25 : 8) * 1024 * 1024;
  if (typeof input !== "string" || input.length > 4 * Math.ceil(max / 3) || !/^[A-Za-z0-9+/]+=*$/.test(input))
    throw Error("Arquivo inválido ou grande demais.");
  const bytes = Buffer.from(input, "base64");
  if (
    bytes.length > max ||
    bytes.length < 12 ||
    !(
      (mime === "image/jpeg" && bytes.readUIntBE(0, 3) === 0xffd8ff) ||
      (mime === "image/png" && bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") ||
      (mime === "video/mp4" && bytes.toString("ascii", 4, 8) === "ftyp")
    )
  )
    throw Error("Envie JPG ou PNG até 8 MiB ou MP4 até 25 MiB.");
  return bytes;
}

export async function createAdPart(
  client: SupabaseClient,
  org: string,
  action: ExtendedOperation,
  b: Data,
  cap: number | null,
  // Only the owner's panel may point ads to a number scanned in our WhatsApp (not the official API).
  options: { allowScannedNumbers?: boolean; source?: "panel" | "api" } = {},
) {
  const base = await loadInboxContext(client, org);
  const ctx = { ...base, pageToken: base.pageToken ?? "" };
  requireMetaScopes(ctx, ["ads_management"]);
  if (!ctx.pageId || !ctx.adAccountId) throw Error("Selecione a página e a conta de anúncios.");
  const account = ctx.adAccountId;
  if ((b.account !== undefined && b.account !== account) || (b.page !== undefined && b.page !== ctx.pageId))
    throw Error("Os ativos selecionados mudaram. Atualize a página antes de continuar.");
  const info = await adsLeadsGraph(ctx, account, { fields: "id,currency,account_status" }, false);
  if (info.id !== account || info.currency !== "BRL" || Number(info.account_status) !== 1)
    throw Error("Selecione uma conta ativa em reais.");
  const receipt = (kind: string, id: string) => mediaReceipt(ctx.config.appSecret, org, account, kind, id);
  async function parent(id: string, fields: string) {
    const obj = await adsLeadsGraph(ctx, id, { fields: "id,account_id," + fields }, false);
    if (obj.id !== id || String(obj.account_id) !== account.replace(/^act_/, ""))
      throw Error("Objeto fora da conta selecionada.");
    return obj;
  }
  async function write(path: string, args: Record<string, string>, video?: Blob) {
    try {
      const result = await adsLeadsGraph(ctx, account + "/" + path, args, false, "POST", video);
      if (path === "adimages") {
        const hash = field(metaRecord(Object.values(metaRecord(result.images))[0]).hash);
        return { image_hash: hash, receipt: receipt("image", hash) };
      }
      const id = graphId(result.id);
      if (path === "advideos") return { video_id: id, receipt: receipt("video", id) };
      if (args.status === "PAUSED") {
        const check = await parent(id, "status");
        if (check.status !== "PAUSED") throw Error("Pausa não confirmada.");
      }
      return { id, account_id: account, ...(args.status ? { status: "PAUSED" } : {}) };
    } catch (e) {
      if (e instanceof MetaGraphError && e.definitive && path === "adsets" && args.destination_type === "WHATSAPP" && /whatsapp|phone|n[uú]mero/i.test(e.message))
        throw new MetaGraphError(LINK_WHATSAPP_TO_PAGE + " (Meta: " + e.message.slice(0, 160) + ")", true);
      if (e instanceof MetaGraphError && e.definitive) throw e;
      throw Object.assign(Error("Resposta incerta. Confira a conta de anúncios antes de repetir."), {
        uncertain: true,
      });
    }
  }
  if (action === "upload_ad_media") {
    // A file from the company's own library (uploaded, created by AI or imported from its Instagram/Facebook).
    if (b.media_id !== undefined) {
      const library = await libraryMedia(client, org, b.media_id);
      if (library.contentType === "video/mp4") return write("advideos", { file_url: library.url, title: "ConnectyHub" });
      const response = await fetch(library.url, { redirect: "error", signal: AbortSignal.timeout(30000) });
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!response.ok || bytes.length > 8 * 1024 * 1024) throw Error("Imagem da biblioteca indisponível ou acima de 8 MB.");
      return write("adimages", { bytes: bytes.toString("base64") });
    }
    const bytes = mediaBytes(b.mime_type, b.base64);
    return b.mime_type === "video/mp4"
      ? write("advideos", { title: "ConnectyHub" }, new Blob([new Uint8Array(bytes)], { type: "video/mp4" }))
      : write("adimages", { bytes: bytes.toString("base64") });
  }
  if (action === "create_audience") return createAudience(client, org, ctx, b);
  if (action === "audiences") return { audiences: await listAudiences(ctx) };
  if (action === "publish_campaign") {
    // Spends money: only after the person confirmed the exact amount the server reads from Meta now.
    if (b.confirmed !== true) throw Error("Confirme com a pessoa a publicação e a verba antes de publicar.");
    if (cap === null) throw Error("Publicar pela API depende de um teto de orçamento definido pela administração da ConnectyHub.");
    const campaign_id = graphId(b.campaign_id);
    const tree = await readCampaignTree(ctx, campaign_id);
    if (tree.accountId !== account.replace(/^act_/, "")) throw Error("Campanha fora da conta selecionada.");
    const spend = treeSpend(tree);
    if (!spend.ads) throw Error("A campanha ainda não tem anúncio. Termine o anúncio antes de publicar.");
    if (!spend.dailyMinor && !spend.lifetimeMinor) throw Error("A campanha não tem verba definida.");
    const sameMoney = (v: unknown, expected: number) => typeof v === "number" && Math.round(v * 100) === expected;
    if (spend.dailyMinor ? !sameMoney(b.approved_daily_brl, spend.dailyMinor) : !sameMoney(b.approved_total_brl, spend.lifetimeMinor))
      throw Error(`A verba confirmada não confere com a campanha (${spend.dailyMinor ? `R$ ${(spend.dailyMinor / 100).toFixed(2)} por dia` : `R$ ${(spend.lifetimeMinor / 100).toFixed(2)} no total`}). Confirme o valor correto com a pessoa.`);
    if (spend.dailyMinor > cap * 100) throw Error(`Verba diária acima do teto (R$ ${cap.toFixed(2)}).`);
    let after;
    try { after = await activateTree(ctx, tree); }
    catch (e) {
      if (e instanceof MetaGraphError && e.definitive) throw e;
      throw Object.assign(Error("A Meta não confirmou a publicação. Confira a campanha antes de repetir."), { uncertain: true });
    }
    try {
      await client.from("maintenance_audit_logs").insert({ event_type: "meta_campaign_publish", target_table: "meta_campaign",
        metadata: { organization_id: org, ad_account_id: account, campaign_id, daily_minor: spend.dailyMinor, lifetime_minor: spend.lifetimeMinor, start: spend.start, status: after.status } });
    } catch { /* auditoria complementar */ }
    const scheduled = spend.start !== null && Date.parse(spend.start) > Date.now() + 60000;
    await recordCampaign(client, org, { campaign_id, ad_account_id: account, published_at: new Date().toISOString(), ...(spend.start ? { start_at: spend.start } : {}) });
    return { id: campaign_id, status: after.status, scheduled, start_time: spend.start,
      message: scheduled ? `Agendada: começa ${describeStart(spend.start!)}.` : "Publicada. A Meta revisa o anúncio e começa a entregar em seguida." };
  }
  const name = field(b.name);
  if (action === "create_ad") {
    const adset_id = graphId(b.adset_id),
      creative_id = graphId(b.creative_id);
    const set = await parent(adset_id, "status,campaign_id,daily_budget,lifetime_budget");
    if (set.status !== "PAUSED" || !(Number(set.daily_budget) > 0) || Number(set.lifetime_budget) > 0)
      throw Error("Escolha um conjunto pausado com orçamento diário.");
    parseDailyBudget(Number(set.daily_budget) / 100, cap);
    const campaign = await parent(graphId(set.campaign_id), "status");
    if (campaign.status !== "PAUSED") throw Error("Pause a campanha primeiro.");
    const creative = await parent(creative_id, "object_story_spec");
    if (metaRecord(creative.object_story_spec).page_id !== ctx.pageId)
      throw Error("Criativo de outra página.");
    return write("ads", { name, adset_id, creative: JSON.stringify({ creative_id }), status: "PAUSED" });
  }
  if (action === "create_lead_form") {
    requireMetaScopes(ctx, ["pages_manage_ads", "leads_retrieval"]);
    const questions = Array.isArray(b.questions) ? [...new Set(b.questions)] : [];
    if (!questions.length || questions.length > 4 || questions.some(q => !["FULL_NAME", "PHONE", "EMAIL", "CITY"].includes(String(q))))
      throw Error("Escolha de 1 a 4 perguntas: nome, telefone, e-mail ou cidade.");
    // Questions of the business (e.g. "Qual a sua renda?"), with or without answer options.
    const custom = Array.isArray(b.custom_questions) ? b.custom_questions.slice(0, 6).map((raw, i) => {
      const q = metaRecord(raw), label = field(q.label, 80);
      const options = Array.isArray(q.options) ? q.options.map(o => field(o, 60)).slice(0, 10) : [];
      const key = (label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "pergunta") + "_" + (i + 1);
      return { type: "CUSTOM", key, label, ...(options.length >= 2 ? { options: options.map((value, n) => ({ value, key: `${key}_${n + 1}` })) } : {}) };
    }) : [];
    const privacy = website(b.privacy_url);
    const thanks = b.thank_you_url === undefined || b.thank_you_url === "" ? null : website(b.thank_you_url);
    let formId = "";
    try {
      const created = await adsLeadsGraph(ctx, ctx.pageId + "/leadgen_forms", {
        name,
        locale: "PT_BR",
        questions: JSON.stringify([...questions.map(type => ({ type })), ...custom]),
        ...(b.higher_intent === true ? { is_optimized_for_quality: "true" } : {}),
        privacy_policy: JSON.stringify({ url: privacy, link_text: "Política de privacidade" }),
        ...(thanks ? { follow_up_action_url: thanks } : {}),
        // Thank-you screen: the next step chosen in the form template (WhatsApp, sales page or "we will call you").
        ...(thanks || b.thank_you_title ? { thank_you_page: JSON.stringify({
          title: b.thank_you_title ? field(b.thank_you_title, 60) : "Obrigado!",
          body: b.thank_you_body ? field(b.thank_you_body, 300) : "Recebemos seus dados. Em breve falamos com você.",
          button_type: "VIEW_WEBSITE",
          button_text: b.thank_you_button ? field(b.thank_you_button, 30) : "Continuar",
          website_url: thanks ?? privacy,
        }) } : {}),
      }, true, "POST");
      formId = graphId(created.id);
    } catch (e) {
      if (e instanceof MetaGraphError && /terms|tos|termos/i.test(e.message))
        throw new MetaGraphError("A Página ainda não aceitou os Termos de Anúncios de Cadastro da Meta. Aceite em https://www.facebook.com/ads/leadgen/tos e tente de novo.", true);
      if (e instanceof MetaGraphError && e.definitive) throw e;
      throw Object.assign(Error("Resposta incerta. Confira os formulários da Página antes de repetir."), { uncertain: true });
    }
    // New leads from this form go straight to the CRM; the form exists even if this link fails.
    const crm = await setLeadForm(ctx, formId, true).then(() => true).catch(() => false);
    return { id: formId, receipt: receipt("form", formId), crm_connected: crm };
  }
  if (typeof b.destination !== "string" || !Object.hasOwn(objectiveChoices, b.destination)) throw Error("Destino inválido.");
  const destination = b.destination as AdDestination;
  const whatsapp = destination === "WHATSAPP", leadForm = destination === "LEAD_FORM";
  const messenger = destination === "MESSENGER", direct = destination === "INSTAGRAM_DIRECT", call = destination === "PHONE_CALL", canvas = destination === "INSTANT_EXPERIENCE";
  if (direct && !ctx.instagramId) throw Error("Conecte o Instagram da empresa em Contas conectadas para anunciar no Direct.");
  // Objective as in Meta's Ads Manager; each destination accepts only the objectives it can deliver.
  const objective = b.objective === undefined ? defaultObjective(destination) : String(b.objective);
  if (!objectiveChoices[destination].some(c => c.objective === objective)) throw Error("Objetivo não combina com o destino escolhido.");
  // Website traffic must be measured by an active production Pixel of this same ad account.
  if (destination === "WEBSITE" && (action === "create_campaign" || action === "create_adset")) await assertWebsitePixel(client, org, account);
  const country = String(b.country ?? "");
  if (action !== "create_creative" && !/^[A-Z]{2}$/.test(country))
    throw Error("Use a sigla do país com duas letras.");
  // Platform rule: an ad that promotes a product under a "block_all" rule is not created.
  if ((action === "create_campaign" || action === "create_creative") &&
    await findBlockedPublishingContent(client, [name, ...["message", "headline", "description"].map(k => typeof b[k] === "string" ? b[k] as string : null)]))
    throw new MetaGraphError(CONTENT_NOT_ACCEPTED_MESSAGE, true);
  if (action === "create_campaign") {
    const category = field(b.category);
    if (!["NONE", "HOUSING", "CREDIT", "EMPLOYMENT"].includes(category))
      throw Error("Informe a categoria especial aplicável.");
    // Budget per ad set (default) or for the whole campaign (Meta distributes it among the ad sets).
    const campaignBudget = b.budget_mode === "CAMPAIGN";
    const budget: Record<string, string> = {};
    if (campaignBudget) {
      const daily = b.daily_budget_brl, total = b.lifetime_budget_brl;
      if ((daily === undefined) === (total === undefined)) throw Error("Informe a verba diária ou a verba total da campanha.");
      const value = Number(daily ?? total);
      if (typeof (daily ?? total) !== "number" || Math.abs(value * 100 - Math.round(value * 100)) > 0.00001) throw Error("Informe a verba em reais com até duas casas decimais.");
      const cents = daily !== undefined ? parseDailyBudget(value, cap) : Math.round(value * 100);
      if (daily === undefined && (cents < 100 || cap === null || cents > cap * 100 * 90)) throw Error("Verba total fora do limite.");
      budget[daily !== undefined ? "daily_budget" : "lifetime_budget"] = String(cents);
      budget.bid_strategy = bid(b.bid_strategy);
      if (budget.bid_strategy === MIN_ROAS && (destination !== "WEBSITE" || objective !== "OUTCOME_SALES")) throw Error("O retorno mínimo vale só para vendas no site ou na loja.");
    }
    const created = await write("campaigns", {
      name,
      objective,
      status: "PAUSED",
      ...budget,
      ...(campaignBudget ? {} : { is_adset_budget_sharing_enabled: "false" }),
      special_ad_categories: JSON.stringify(category === "NONE" ? [] : [category]),
      ...(category === "NONE" ? {} : { special_ad_category_country: JSON.stringify([country]) }),
    });
    if ("id" in created && created.id) await recordCampaign(client, org, { campaign_id: String(created.id), ad_account_id: account, name, destination, objective, created_by: options.source ?? "api" });
    return created;
  }
  let phone = "";
  if (whatsapp && options.allowScannedNumbers && b.whatsapp_instance_id !== undefined) {
    phone = await scannedPhone(client, org, b.whatsapp_instance_id);
  } else if (whatsapp) {
    const sender = await officialConnection(client, org, graphId(b.connection_id));
    phone = sender?.display_phone?.replace(/\D/g, "") ?? "";
    if (!/^\d{8,15}$/.test(phone)) throw Error("Número de WhatsApp indisponível para esta empresa.");
  }
  if (action === "create_adset") {
    const campaign_id = graphId(b.campaign_id);
    const campaign = await parent(
      campaign_id,
      "status,objective,daily_budget,lifetime_budget,bid_strategy,special_ad_categories,special_ad_category_country",
    );
    if (campaign.status !== "PAUSED" || !objectiveChoices[destination].some(c => c.objective === campaign.objective))
      throw Error("Use a campanha pausada do destino escolhido.");
    const campaignObjective = String(campaign.objective);
    const campaignBudget = Number(campaign.daily_budget) > 0 || Number(campaign.lifetime_budget) > 0;
    const special = Array.isArray(campaign.special_ad_categories) && campaign.special_ad_categories.some(c => c !== "NONE");
    if (
      Array.isArray(campaign.special_ad_category_country) &&
      campaign.special_ad_category_country.length &&
      !campaign.special_ad_category_country.includes(country)
    )
      throw Error("País diferente da categoria declarada.");
    const cents = (v: unknown) => {
      if (typeof v !== "number" || Math.abs(v * 100 - Math.round(v * 100)) > 0.00001) throw Error("Informe o orçamento em reais com até duas casas decimais.");
      return Math.round(v * 100);
    };
    const lifetime = !campaignBudget && b.lifetime_budget_brl !== undefined;
    const schedule = parseSchedule(b.start_time, b.end_time, lifetime || Number(campaign.lifetime_budget) > 0);
    const budget: Record<string, string> = {};
    if (!campaignBudget) {
      if (lifetime) {
        const total = cents(b.lifetime_budget_brl);
        parseDailyBudget(total / 100 / (schedule.days ?? 1), cap);
        budget.lifetime_budget = String(total);
      } else budget.daily_budget = String(parseDailyBudget(cents(b.daily_budget_brl) / 100, cap));
    } else if (b.daily_budget_brl !== undefined || b.lifetime_budget_brl !== undefined)
      throw Error("A verba desta campanha fica na campanha; não informe verba no conjunto.");
    // Optimization goal and, for website sales or sign-ups, the Pixel event Meta looks for.
    const goal = findGoal(destination, campaignObjective, b.optimization_goal === undefined ? undefined : String(b.optimization_goal), b.pixel_event === undefined ? undefined : String(b.pixel_event));
    if (!goal) throw Error("Meta de otimização inválida para este objetivo.");
    let pixelObject: Record<string, string> | null = null;
    if (goal.pixelEvent) {
      const pixel = await pixelConfiguration(client, org);
      if (!pixel?.pixel_id) throw Error("Conecte o Pixel antes de otimizar para compras ou cadastros no site.");
      pixelObject = { pixel_id: String(pixel.pixel_id), custom_event_type: goal.pixelEvent };
    }
    const strategy = campaignBudget ? null : bid(b.bid_strategy);
    const bidAmount = b.bid_amount_brl === undefined ? null : cents(b.bid_amount_brl);
    if (strategy && strategy !== "LOWEST_COST_WITHOUT_CAP" && strategy !== MIN_ROAS && !bidAmount) throw Error("Informe o valor do custo-alvo ou do lance.");
    // Highest purchase value: no cost or bid cap; the minimum return stays on the ad set even with the campaign's budget.
    const effectiveBid = strategy ?? String(campaign.bid_strategy ?? "");
    if (effectiveBid === MIN_ROAS && goal.value !== "VALUE") throw Error("O retorno mínimo exige a meta de maior valor em compras.");
    if (goal.value === "VALUE" && (bidAmount || !["", "LOWEST_COST_WITHOUT_CAP", MIN_ROAS].includes(effectiveBid))) throw Error("Com a meta de maior valor em compras, use o lance automático ou o retorno mínimo.");
    if (b.min_roas !== undefined && effectiveBid !== MIN_ROAS) throw Error("Escolha o lance de retorno mínimo para informar o retorno.");
    const floor = effectiveBid === MIN_ROAS ? roasFloor(b.min_roas) : null;
    const target = (v: unknown) => v === undefined || v === null ? null : typeof v === "number" ? v : Number.NaN;
    const limits = b.min_spend_brl === undefined && b.max_spend_brl === undefined ? {}
      : spendLimitFields({ dailyMinor: Number(campaign.daily_budget) || 0, lifetimeMinor: Number(campaign.lifetime_budget) || 0 }, target(b.min_spend_brl), target(b.max_spend_brl));
    const end = schedule.end;
    // Ad scheduling (days and hours): Meta accepts it only with a budget for the whole period.
    const dayparts = parseDayparts(b.dayparts);
    if (dayparts?.length && !(lifetime || Number(campaign.lifetime_budget) > 0)) throw Error("Para escolher dias e horários, use verba total do período (não diária).");
    // Frequency cap: Meta accepts it only on reach and ThruPlay ad sets, counting impressions (1 to 90).
    const capRaw = b.frequency_cap === undefined || b.frequency_cap === null ? null : metaRecord(b.frequency_cap);
    const freqCap = capRaw ? { interval_days: Number(capRaw.interval_days), max_frequency: Number(capRaw.max_frequency) } : null;
    if (freqCap && (![freqCap.interval_days, freqCap.max_frequency].every(n => Number.isInteger(n) && n >= 1 && n <= 90))) throw Error("Limite de frequência: de 1 a 90 vezes em 1 a 90 dias.");
    if (freqCap && !["REACH", "THRUPLAY"].includes(goal.value)) throw Error("O limite de frequência vale só para meta de alcance ou ThruPlay.");
    const cityKeys = [...new Set([...(b.city_key !== undefined ? [b.city_key] : []), ...(Array.isArray(b.city_keys) ? b.city_keys : [])])];
    if (cityKeys.length > 25 || cityKeys.some(k => typeof k !== "string" || !/^\d{1,30}$/.test(k)))
      throw Error("Use de 1 a 25 cidades com o código fornecido pela Meta.");
    const geo_locations = cityKeys.length
      ? { cities: cityKeys.map(key => ({ key, radius: 25, distance_unit: "kilometer" })) }
      : { countries: [country] };
    const awareness = campaignObjective === "OUTCOME_AWARENESS";
    // Advantage+ sales campaign: Meta turns it on by itself when the three automations are on together —
    // budget in the campaign, Advantage+ audience and Advantage+ placements. Here the last two are forced.
    const advantagePlus = b.advantage_plus === true;
    if (advantagePlus && (campaignObjective !== "OUTCOME_SALES" || !campaignBudget)) throw Error("A campanha Advantage+ de vendas precisa do objetivo Vendas e da verba na campanha.");
    if (advantagePlus && special) throw Error("Campanhas de categoria especial não usam Advantage+ de vendas.");
    const audience = advantagePlus ? { ...metaRecord(b.audience), advantageAudience: true, placements: { automatic: true } } : b.audience;
    await recordCampaign(client, org, { campaign_id, ad_account_id: account, destination, whatsapp_phone: whatsapp && phone ? phone : null,
      start_at: schedule.start !== null ? new Date(schedule.start).toISOString() : null, end_at: end !== null ? new Date(end).toISOString() : null });
    return write("adsets", {
      name,
      campaign_id,
      status: "PAUSED",
      ...budget,
      ...(schedule.start !== null ? { start_time: new Date(schedule.start).toISOString() } : {}),
      ...(end !== null ? { end_time: new Date(end).toISOString() } : {}),
      ...(strategy ? { bid_strategy: strategy } : {}),
      ...(bidAmount ? { bid_amount: String(bidAmount) } : {}),
      ...(floor ? { bid_constraints: JSON.stringify({ roas_average_floor: floor }) } : {}),
      ...limits,
      optimization_goal: goal.value,
      billing_event: "IMPRESSIONS",
      ...(dayparts?.length ? { pacing_type: JSON.stringify(["day_parting"]), adset_schedule: JSON.stringify(dayparts) } : {}),
      ...(freqCap ? { frequency_control_specs: JSON.stringify([{ event: "IMPRESSIONS", ...freqCap }]) } : {}),
      // Conversion window chosen by the advertiser; only website conversions measured by the Pixel accept it.
      ...(goal.pixelEvent && typeof b.attribution === "string" && Object.hasOwn(attributionChoices, b.attribution)
        ? { attribution_spec: JSON.stringify(attributionChoices[b.attribution as Attribution].spec) } : {}),
      ...(awareness || canvas ? {} : { destination_type: leadForm ? "ON_AD" : destination }),
      targeting: JSON.stringify(buildTargeting(geo_locations, audience, special)),
      ...(whatsapp
        ? { promoted_object: JSON.stringify({ page_id: ctx.pageId, whatsapp_phone_number: phone }) }
        : leadForm || messenger || direct || call ? { promoted_object: JSON.stringify({ page_id: ctx.pageId }) }
        : pixelObject ? { promoted_object: JSON.stringify(pixelObject) } : {}),
    });
  }
  if (action !== "create_creative") throw Error("Operação inválida.");
  // Carousel: 2 to 10 images, each card with its own title, all leading to the same destination.
  const cards = b.carousel === undefined ? null : Array.isArray(b.carousel) && b.carousel.length >= 2 && b.carousel.length <= 10
    ? b.carousel.map(raw => { const c = metaRecord(raw); return { image_hash: field(c.image_hash), receipt: c.image_receipt,
      headline: c.headline === undefined || c.headline === "" ? "" : field(c.headline, 255), description: c.description === undefined || c.description === "" ? "" : field(c.description, 255) }; })
    : (() => { throw Error("O carrossel precisa de 2 a 10 imagens."); })();
  if (cards?.some(c => receipt("image", c.image_hash) !== c.receipt)) throw Error("Use os comprovantes de mídia desta empresa e conta.");
  const video_id = !cards && b.video_id ? graphId(b.video_id) : null;
  // A video may go without a cover: Meta's own frame of the video is used.
  const image_hash = cards || (video_id && (b.image_hash === undefined || b.image_hash === "")) ? "" : field(b.image_hash);
  if (
    (image_hash && receipt("image", image_hash) !== b.image_receipt) ||
    (video_id && receipt("video", video_id) !== b.video_receipt)
  )
    throw Error("Use os comprovantes de mídia desta empresa e conta.");
  let image_url = "";
  if (video_id && !image_hash) {
    const video = await adsLeadsGraph(ctx, video_id, { fields: "status,thumbnails" }, false);
    const thumbs = metaRecord(video.thumbnails).data;
    image_url = Array.isArray(thumbs) ? String(metaRecord(thumbs[0]).uri || "") : "";
    if (metaRecord(video.status).video_status !== "ready" || !/^https:\/\//.test(image_url))
      throw new MetaGraphError("A Meta ainda está processando o vídeo. Aguarde um minuto e toque em Retomar criação.", true);
  }
  const headline = b.headline === undefined || b.headline === "" ? "" : field(b.headline, 255);
  const description = b.description === undefined || b.description === "" ? "" : field(b.description, 255);
  const ctaType = b.call_to_action === undefined || b.call_to_action === "" ? null : String(b.call_to_action);
  if (ctaType && !ctaAllowed(destination, ctaType)) throw Error("Botão de ação inválido para este destino.");
  let formId = "";
  if (leadForm) {
    formId = graphId(b.lead_gen_form_id);
    if (receipt("form", formId) !== b.lead_form_receipt) throw Error("Use o formulário criado para esta empresa e conta.");
  }
  // Instant Experience: the ad opens a full-screen page made at Meta; only a published one of this Page is accepted.
  let canvasLink = "";
  if (canvas) {
    const canvasId = graphId(b.canvas_id);
    const found = (await listCanvases(ctx)).find(c => c.id === canvasId);
    if (!found) throw Error("Escolha uma experiência instantânea publicada desta Página.");
    canvasLink = found.link;
  }
  const tel = call ? phoneE164(String(b.phone ?? "")) : "";
  if (call && !tel) throw Error("Informe o telefone que vai receber as ligações, com DDD.");
  // Meta's documented placeholder link for ads that open an instant form; message ads point at the Page.
  const pageLink = "https://www.facebook.com/" + ctx.pageId;
  const link = whatsapp ? "https://wa.me/" + phone : leadForm ? "http://fb.me/" : messenger || direct || call ? pageLink : canvas ? canvasLink : website(b.link);
  const call_to_action = leadForm
    ? { type: ctaType ?? "SIGN_UP", value: { lead_gen_form_id: formId } }
    : messenger ? { type: "MESSAGE_PAGE", value: { app_destination: "MESSENGER" } }
    : direct ? { type: "INSTAGRAM_MESSAGE", value: { app_destination: "INSTAGRAM_DIRECT" } }
    : call ? { type: "CALL_NOW", value: { link: "tel:" + tel } }
    : {
        type: whatsapp ? "WHATSAPP_MESSAGE" : ctaType ?? "LEARN_MORE",
        value: { link, ...(whatsapp ? { app_destination: "WHATSAPP" } : {}) },
      };
  // An existing Facebook or Instagram post as the ad: keeps its likes and comments. Only recent posts of this
  // Page and this Instagram, that Meta says can be promoted.
  if (b.existing_post !== undefined) {
    const chosen = metaRecord(b.existing_post), network = chosen.network === "instagram" ? "instagram" : "facebook";
    if (leadForm || call) throw Error("Publicação existente não serve para formulário ou ligação. Use um anúncio novo.");
    if (network === "instagram" && !ctx.instagramId) throw Error("Conecte o Instagram da empresa em Contas conectadas.");
    const post = (await listPromotablePosts(ctx, network)).find(p => p.id === String(chosen.id ?? ""));
    if (!post) throw Error("Escolha uma publicação recente desta Página ou deste Instagram.");
    if (!post.eligible) throw Error(post.reason || "A Meta não permite anunciar esta publicação.");
    const tags: Record<string, string> = destination === "WEBSITE" ? { url_tags: withUrlTags(parseExtraUrlTags(b.url_tags_extra)) } : {};
    if (network === "facebook") return { ...(await write("adcreatives", { name, object_story_id: post.id, ...tags })), existing_post: "facebook",
      text_options_note: "A publicação do Facebook vai como está, com o texto e o botão que ela já tem." };
    const base = { name, object_id: ctx.pageId, instagram_user_id: String(ctx.instagramId), source_instagram_media_id: post.id, ...tags };
    try { return { ...(await write("adcreatives", { ...base, call_to_action: JSON.stringify(call_to_action) })), existing_post: "instagram" }; }
    catch (e) {
      if (!(e instanceof MetaGraphError && e.definitive)) throw e;
      return { ...(await write("adcreatives", base)), existing_post: "instagram", text_options_note: "A Meta não aceitou o botão nesta publicação; o anúncio sai sem botão." };
    }
  }
  const message = field(b.message, 2200);
  // Flexible format: several photos and videos; Meta assembles each delivery as a single image, video or carousel.
  if (b.flexible !== undefined) {
    if (destination !== "WEBSITE") throw Error("O formato flexível vale para anúncios que levam ao site.");
    const items = Array.isArray(b.flexible) ? b.flexible.map(metaRecord) : [];
    if (items.length < 2 || items.length > 10) throw Error("O formato flexível usa de 2 a 10 fotos ou vídeos.");
    const images: { hash: string }[] = [], videos: { video_id: string; thumbnail_url: string }[] = [];
    for (const it of items) {
      if (it.video_id) {
        const id = graphId(it.video_id);
        if (receipt("video", id) !== it.video_receipt) throw Error("Use os comprovantes de mídia desta empresa e conta.");
        const video = await adsLeadsGraph(ctx, id, { fields: "status,thumbnails" }, false);
        const thumbs = metaRecord(video.thumbnails).data, thumb = Array.isArray(thumbs) ? String(metaRecord(thumbs[0]).uri || "") : "";
        if (metaRecord(video.status).video_status !== "ready" || !/^https:\/\//.test(thumb)) throw new MetaGraphError("A Meta ainda está processando um dos vídeos. Aguarde um minuto e toque em Retomar criação.", true);
        videos.push({ video_id: id, thumbnail_url: thumb });
      } else {
        const hash = field(it.image_hash);
        if (receipt("image", hash) !== it.image_receipt) throw Error("Use os comprovantes de mídia desta empresa e conta.");
        images.push({ hash });
      }
    }
    const site = website(b.link), tags = withUrlTags(parseExtraUrlTags(b.url_tags_extra));
    const flexSpec = (optimization: boolean) => JSON.stringify({ ...(images.length ? { images } : {}), ...(videos.length ? { videos } : {}),
      bodies: [{ text: message }], ...(headline ? { titles: [{ text: headline }] } : {}), ...(description ? { descriptions: [{ text: description }] } : {}),
      link_urls: [{ website_url: site }], call_to_action_types: [ctaType ?? "LEARN_MORE"], ad_formats: ["AUTOMATIC_FORMAT"], ...(optimization ? { optimization_type: "FORMAT_AUTOMATION" } : {}) });
    const flexBase = { name, url_tags: tags, object_story_spec: JSON.stringify({ page_id: ctx.pageId, ...(ctx.instagramId ? { instagram_user_id: ctx.instagramId } : {}) }) };
    try { return { ...(await write("adcreatives", { ...flexBase, asset_feed_spec: flexSpec(true) })), flexible: true }; }
    catch (e) { if (!(e instanceof MetaGraphError && e.definitive)) throw e; }
    // Meta refused the flexible format for this account: a carousel of the photos keeps the ad (said to the owner).
    if (images.length < 2) throw Error("A Meta não aceitou o formato flexível nesta conta. Use foto, vídeo ou carrossel.");
    const cta = { type: ctaType ?? "LEARN_MORE", value: { link: site } };
    const carousel = { page_id: ctx.pageId, ...(ctx.instagramId ? { instagram_user_id: ctx.instagramId } : {}), link_data: { message, call_to_action: cta, link: site, multi_share_optimized: true,
      child_attachments: images.map(i => ({ image_hash: i.hash, link: site, call_to_action: cta, ...(headline ? { name: headline } : {}) })) } };
    return { ...(await write("adcreatives", { name, url_tags: tags, object_story_spec: JSON.stringify(carousel) })), flexible: false,
      text_options_note: `A Meta não aceitou o formato flexível nesta conta; o anúncio virou um carrossel com as fotos${videos.length ? " (os vídeos ficaram de fora)" : ""}.` };
  }
  // More texts for the same ad: Meta shows the combination that performs best for each person.
  const extras = (key: string, max: number) => Array.isArray(b[key]) ? [...new Set((b[key] as unknown[]).map(v => typeof v === "string" ? v.trim() : "").filter(Boolean))].slice(0, MAX_TEXT_OPTIONS - 1).map(v => field(v, max)) : [];
  const moreMessages = extras("extra_messages", 1024).filter(v => v !== message), moreHeadlines = extras("extra_headlines", 255).filter(v => v !== headline);
  if (moreHeadlines.length && !headline) throw Error("Preencha o título principal antes das opções extras de título.");
  const spec = {
    page_id: ctx.pageId,
    ...(ctx.instagramId ? { instagram_user_id: ctx.instagramId } : {}),
    ...(video_id
      ? { video_data: { message, call_to_action, video_id, ...(image_hash ? { image_hash } : { image_url }), ...(headline ? { title: headline } : {}), ...(description ? { link_description: description } : {}) } }
      : cards ? { link_data: { message, call_to_action, link, multi_share_optimized: false, multi_share_end_card: false,
          child_attachments: cards.map(c => ({ image_hash: c.image_hash, link, call_to_action, ...(c.headline || headline ? { name: c.headline || headline } : {}), ...(c.description || description ? { description: c.description || description } : {}) })) } }
      : { link_data: { message, call_to_action, image_hash, link, ...(headline ? { name: headline } : {}), ...(description ? { description } : {}) } }),
  };
  // Website ads carry the campaign and ad ids, so the visit joins the lead file with a confirmed origin.
  const creativeArgs = { name, object_story_spec: JSON.stringify(spec), ...(destination === "WEBSITE" ? { url_tags: withUrlTags(parseExtraUrlTags(b.url_tags_extra)) } : {}) };
  // Advantage+ enhancements chosen one by one (on or off); absent, Meta keeps its own defaults.
  const dof = enhancementSpec(b.enhancements, cards ? "carousel" : video_id ? "video" : "image");
  // Extra texts do not combine with a carousel: Meta varies the cards, not the texts.
  const useExtras = !cards && (moreMessages.length > 0 || moreHeadlines.length > 0);
  const feed = useExtras ? {
    bodies: [message, ...moreMessages].map(text => ({ text })),
    ...(headline ? { titles: [headline, ...moreHeadlines].map(text => ({ text })) } : {}),
    optimization_type: "DEGREES_OF_FREEDOM",
  } : null;
  const notes: string[] = [];
  // A vertical image for stories and reels, and the square one for feeds ("personalizar por posicionamento").
  const storyHash = b.story_image_hash === undefined || b.story_image_hash === "" ? "" : field(b.story_image_hash);
  if (storyHash && receipt("image", storyHash) !== b.story_image_receipt) throw Error("Use os comprovantes de mídia desta empresa e conta.");
  if (storyHash && (cards || video_id || destination !== "WEBSITE")) throw Error("A imagem vertical separada vale para anúncio de foto que leva ao site.");
  const placementSpec = (reels: boolean) => JSON.stringify({
    ad_formats: ["SINGLE_IMAGE"], optimization_type: "PLACEMENT",
    images: [{ hash: image_hash, adlabels: [{ name: "ch_feed" }] }, { hash: storyHash, adlabels: [{ name: "ch_vertical" }] }],
    bodies: [{ text: message }], ...(headline ? { titles: [{ text: headline }] } : {}), ...(description ? { descriptions: [{ text: description }] } : {}),
    link_urls: [{ website_url: link }], call_to_action_types: [call_to_action.type],
    asset_customization_rules: [
      { image_label: { name: "ch_feed" }, customization_spec: { publisher_platforms: ["facebook", "instagram"], facebook_positions: ["feed", "marketplace", "video_feeds", "search"], instagram_positions: ["stream", "explore", "explore_home", "profile_feed"] } },
      { image_label: { name: "ch_vertical" }, customization_spec: { publisher_platforms: ["facebook", "instagram"], facebook_positions: ["story", ...(reels ? ["facebook_reels"] : [])], instagram_positions: ["story", ...(reels ? ["reels"] : [])] } },
    ],
  });
  const placementBase = { name, object_story_spec: JSON.stringify({ page_id: ctx.pageId, ...(ctx.instagramId ? { instagram_user_id: ctx.instagramId } : {}) }), ...(creativeArgs.url_tags ? { url_tags: creativeArgs.url_tags } : {}) };
  if (storyHash && (dof || feed)) notes.push("Com imagem vertical separada, o anúncio usa só o texto principal e sem melhorias automáticas.");
  if (cards && (moreMessages.length || moreHeadlines.length)) notes.push("No carrossel a Meta não usa opções extras de texto; o anúncio usa o texto principal.");
  // Most complete first; each refusal of Meta drops one optional part and says so, the ad itself is kept.
  const attempts: { args: Record<string, string>; drop?: string }[] = storyHash ? [
    { args: { ...placementBase, asset_feed_spec: placementSpec(true) } },
    { args: { ...placementBase, asset_feed_spec: placementSpec(false) }, drop: "A Meta não aceitou a imagem vertical nos reels; ela vale para os stories." },
    { args: creativeArgs, drop: "A Meta não aceitou a imagem vertical separada; o anúncio usa a mesma imagem em todos os lugares." },
  ] : [
    { args: { ...creativeArgs, ...(feed ? { asset_feed_spec: JSON.stringify(feed) } : {}), ...(dof ? { degrees_of_freedom_spec: JSON.stringify(dof) } : {}) } },
    ...(dof ? [{ args: { ...creativeArgs, ...(feed ? { asset_feed_spec: JSON.stringify(feed) } : {}) }, drop: "A Meta não aceitou as melhorias automáticas escolhidas neste formato; o anúncio sai como você montou." }] : []),
    ...(feed ? [{ args: creativeArgs, drop: "A Meta não aceitou as opções extras de texto neste formato; o anúncio usa o texto principal." }] : []),
  ];
  for (const [i, attempt] of attempts.entries()) {
    try {
      const created = await write("adcreatives", attempt.args);
      const extrasKept = Boolean(feed) && "asset_feed_spec" in attempt.args;
      const note = [...notes, ...attempts.slice(1, i + 1).map(a => a.drop!)].join(" ");
      return { ...created, ...(feed ? { text_options: extrasKept ? 1 + moreMessages.length : 1 } : {}), ...(note ? { text_options_note: note } : {}),
        ...(dof ? { enhancements: "degrees_of_freedom_spec" in attempt.args ? "applied" : "dropped" } : {}) };
    } catch (e) {
      if (!(e instanceof MetaGraphError && e.definitive) || i === attempts.length - 1) throw e;
    }
  }
  throw Error("Não foi possível montar o anúncio.");
}

/** A JPG/PNG/MP4 from this company's own media library, with its public address. */
export async function libraryMedia(client: SupabaseClient, org: string, id: unknown) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw Error("Escolha uma mídia da biblioteca desta empresa.");
  const row = await client.from("content_pipeline_items").select("id,metadata").eq("organization_id", org).eq("scope", "organization")
    .eq("content_type", "meta_organic_media").eq("id", id).maybeSingle();
  const m = metaRecord(row.data?.metadata);
  const contentType = String(m.content_type);
  if (row.error || !row.data || !["image/jpeg", "image/png", "video/mp4"].includes(contentType) || typeof m.storage_key !== "string" ||
    !m.storage_key.startsWith(`meta/organic/${org}/`) || m.storage_key.includes("..")) throw Error("Esta mídia não está disponível na biblioteca da empresa.");
  const storage = await loadR2Config(client);
  if (!storage.ok) throw Error("Biblioteca indisponível.");
  return { url: buildPublicObjectUrl(storage.config.publicUrl, m.storage_key), contentType };
}

/** Phone of a WhatsApp scanned in this company's attendance (connected, not archived). */
export async function scannedPhone(client: SupabaseClient, org: string, instanceId: unknown) {
  if (typeof instanceId !== "string" || !/^[0-9a-f-]{36}$/i.test(instanceId)) throw Error("Escolha um número de WhatsApp desta empresa.");
  const row = await client.from("whatsapp_instances").select("phone_number,status")
    .eq("organization_id", org).eq("id", instanceId).eq("status", "connected").maybeSingle();
  if (row.error) throw Error("Não foi possível conferir o número de WhatsApp.");
  const phone = String(row.data?.phone_number ?? "").replace(/\D/g, "");
  if (!/^\d{8,15}$/.test(phone)) throw Error("Este WhatsApp não está conectado. Escaneie o QR Code em Atendimento.");
  return phone;
}
/** Meta refuses click-to-WhatsApp ads when the number is not linked to the Page; explain how to link it. */
export const LINK_WHATSAPP_TO_PAGE = "Este número ainda não está vinculado à sua Página do Facebook. Na Meta, abra a Página → Configurações → Contas vinculadas → WhatsApp, digite o número e confirme com o código que chega no WhatsApp. O código aparece aqui no painel.";

/** Published Instant Experiences of the connected Page, with the link an ad opens. */
export async function listCanvases(ctx: Parameters<typeof adsLeadsGraph>[0]) {
  const body = await adsLeadsGraph(ctx, `${ctx.pageId}/canvases`, { fields: "id,name,is_published,canvas_link,last_editor", limit: "100" }, true);
  const rows = Array.isArray(body.data) ? body.data.map(metaRecord) : [];
  return rows.filter(r => r.is_published === true && typeof r.canvas_link === "string" && /^https:\/\/(fb\.com|(www\.|business\.)?facebook\.com)\//.test(r.canvas_link) && /^\d{5,30}$/.test(String(r.id)))
    .map(r => ({ id: String(r.id), name: String(r.name || "Sem nome"), link: String(r.canvas_link) }));
}

/** Media receipt: proves an image hash or video id was sent by this company to this ad account. */
export const mediaReceipt = (secret: string, org: string, account: string, kind: string, id: string) =>
  createHmac("sha256", secret).update(JSON.stringify([org, account, kind, id])).digest("hex");

export type PromotablePost = { id: string; network: "facebook" | "instagram"; text: string; image: string | null; date: string | null; link: string | null; kind: string; eligible: boolean; reason: string | null };
/** Recent posts of the connected Page or Instagram that can become ads, newest first. */
export async function listPromotablePosts(ctx: Parameters<typeof adsLeadsGraph>[0] & { pageId: string; instagramId?: string | null }, network: "facebook" | "instagram"): Promise<PromotablePost[]> {
  const read = async (path: string, fields: string, optional: string) => {
    try { return await adsLeadsGraph(ctx, path, { fields: `${fields},${optional}`, limit: "30" }, true); }
    catch (e) { if (!(e instanceof MetaGraphError && e.definitive)) throw e; return adsLeadsGraph(ctx, path, { fields, limit: "30" }, true); }
  };
  const https = (v: unknown) => typeof v === "string" && v.startsWith("https://") ? v : null;
  if (network === "facebook") {
    const body = await read(`${ctx.pageId}/published_posts`, "id,message,full_picture,created_time,permalink_url", "is_eligible_for_promotion");
    return (Array.isArray(body.data) ? body.data : []).map(metaRecord).filter(p => new RegExp(`^${ctx.pageId}_\\d+$`).test(String(p.id))).map(p => ({
      id: String(p.id), network, text: String(p.message ?? "").slice(0, 300), image: https(p.full_picture), date: typeof p.created_time === "string" ? p.created_time : null,
      link: https(p.permalink_url), kind: "post", eligible: p.is_eligible_for_promotion !== false, reason: p.is_eligible_for_promotion === false ? "A Meta não permite anunciar esta publicação (por exemplo, compartilhamento ou conteúdo restrito)." : null }));
  }
  if (!ctx.instagramId) return [];
  const body = await read(`${ctx.instagramId}/media`, "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp", "boost_eligibility_info");
  return (Array.isArray(body.data) ? body.data : []).map(metaRecord).filter(p => /^\d{5,30}$/.test(String(p.id))).map(p => {
    const boost = metaRecord(p.boost_eligibility_info), eligible = boost.eligible_to_boost !== false;
    return { id: String(p.id), network, text: String(p.caption ?? "").slice(0, 300), image: https(p.thumbnail_url) ?? https(p.media_url), date: typeof p.timestamp === "string" ? p.timestamp : null,
      link: https(p.permalink), kind: String(p.media_product_type || p.media_type || "").toLowerCase(), eligible,
      reason: eligible ? null : "A Meta não permite anunciar esta publicação (por exemplo, música com direitos, marcação de parceria ou conteúdo restrito)." };
  });
}
