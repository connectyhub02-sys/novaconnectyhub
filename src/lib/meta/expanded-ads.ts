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
import { ctaAllowed } from "./ad-options";
import type { ExtendedOperation } from "./expanded-contract";

type Data = Record<string, unknown>;
function field(value: unknown, limit = 150) {
  if (typeof value !== "string" || !value.trim() || value.length > limit)
    throw Error("Campo obrigatório vazio ou muito longo.");
  return value.trim();
}
function graphId(value: unknown) {
  if (typeof value !== "string" || !/^\d{5,30}$/.test(value)) throw Error("Identificador Meta inválido.");
  return value;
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
  options: { allowScannedNumbers?: boolean } = {},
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
  const receipt = (kind: string, id: string) =>
    createHmac("sha256", ctx.config.appSecret)
      .update(JSON.stringify([org, account, kind, id]))
      .digest("hex");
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
    const privacy = website(b.privacy_url);
    const thanks = b.thank_you_url === undefined || b.thank_you_url === "" ? null : website(b.thank_you_url);
    let formId = "";
    try {
      const created = await adsLeadsGraph(ctx, ctx.pageId + "/leadgen_forms", {
        name,
        locale: "PT_BR",
        questions: JSON.stringify(questions.map(type => ({ type }))),
        privacy_policy: JSON.stringify({ url: privacy, link_text: "Política de privacidade" }),
        ...(thanks ? { follow_up_action_url: thanks } : {}),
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
  const destination = b.destination;
  if (destination !== "WEBSITE" && destination !== "WHATSAPP" && destination !== "LEAD_FORM") throw Error("Destino inválido.");
  const whatsapp = destination === "WHATSAPP", leadForm = destination === "LEAD_FORM";
  const objective = whatsapp ? "OUTCOME_ENGAGEMENT" : leadForm ? "OUTCOME_LEADS" : "OUTCOME_TRAFFIC";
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
    return write("campaigns", {
      name,
      objective,
      status: "PAUSED",
      is_adset_budget_sharing_enabled: "false",
      special_ad_categories: JSON.stringify(category === "NONE" ? [] : [category]),
      ...(category === "NONE" ? {} : { special_ad_category_country: JSON.stringify([country]) }),
    });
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
      "status,objective,daily_budget,lifetime_budget,special_ad_categories,special_ad_category_country",
    );
    if (
      campaign.status !== "PAUSED" ||
      campaign.objective !== objective ||
      Number(campaign.daily_budget) > 0 ||
      Number(campaign.lifetime_budget) > 0
    )
      throw Error("Use a campanha pausada do destino escolhido, sem orçamento de campanha.");
    if (
      Array.isArray(campaign.special_ad_category_country) &&
      campaign.special_ad_category_country.length &&
      !campaign.special_ad_category_country.includes(country)
    )
      throw Error("País diferente da categoria declarada.");
    if (
      typeof b.daily_budget_brl !== "number" ||
      Math.abs(b.daily_budget_brl * 100 - Math.round(b.daily_budget_brl * 100)) > 0.00001
    )
      throw Error("Informe o orçamento em reais com até duas casas decimais.");
    const daily_budget = String(parseDailyBudget(b.daily_budget_brl, cap));
    const end = Date.parse(field(b.end_time));
    if (!Number.isFinite(end) || end < Date.now() + 3600000 || end > Date.now() + 90 * 86400000)
      throw Error("Escolha o término entre uma hora e 90 dias.");
    const cityKeys = [...new Set([...(b.city_key !== undefined ? [b.city_key] : []), ...(Array.isArray(b.city_keys) ? b.city_keys : [])])];
    if (cityKeys.length > 25 || cityKeys.some(k => typeof k !== "string" || !/^\d{1,30}$/.test(k)))
      throw Error("Use de 1 a 25 cidades com o código fornecido pela Meta.");
    const geo_locations = cityKeys.length
      ? { cities: cityKeys.map(key => ({ key, radius: 25, distance_unit: "kilometer" })) }
      : { countries: [country] };
    return write("adsets", {
      name,
      campaign_id,
      status: "PAUSED",
      daily_budget,
      end_time: new Date(end).toISOString(),
      bid_strategy: "LOWEST_COST_WITHOUT_CAP",
      optimization_goal: whatsapp ? "CONVERSATIONS" : leadForm ? "LEAD_GENERATION" : "LINK_CLICKS",
      billing_event: "IMPRESSIONS",
      destination_type: leadForm ? "ON_AD" : destination,
      targeting: JSON.stringify({ geo_locations }),
      ...(whatsapp
        ? { promoted_object: JSON.stringify({ page_id: ctx.pageId, whatsapp_phone_number: phone }) }
        : leadForm ? { promoted_object: JSON.stringify({ page_id: ctx.pageId }) } : {}),
    });
  }
  if (action !== "create_creative") throw Error("Operação inválida.");
  const video_id = b.video_id ? graphId(b.video_id) : null;
  // A video may go without a cover: Meta's own frame of the video is used.
  const image_hash = video_id && (b.image_hash === undefined || b.image_hash === "") ? "" : field(b.image_hash);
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
  // Meta's documented placeholder link for ads that open an instant form.
  const link = whatsapp ? "https://wa.me/" + phone : leadForm ? "http://fb.me/" : website(b.link);
  const call_to_action = leadForm
    ? { type: ctaType ?? "SIGN_UP", value: { lead_gen_form_id: formId } }
    : {
        type: whatsapp ? "WHATSAPP_MESSAGE" : ctaType ?? "LEARN_MORE",
        value: { link, ...(whatsapp ? { app_destination: "WHATSAPP" } : {}) },
      };
  const message = field(b.message, 2200);
  const spec = {
    page_id: ctx.pageId,
    ...(ctx.instagramId ? { instagram_user_id: ctx.instagramId } : {}),
    ...(video_id
      ? { video_data: { message, call_to_action, video_id, ...(image_hash ? { image_hash } : { image_url }), ...(headline ? { title: headline } : {}), ...(description ? { link_description: description } : {}) } }
      : { link_data: { message, call_to_action, image_hash, link, ...(headline ? { name: headline } : {}), ...(description ? { description } : {}) } }),
  };
  return write("adcreatives", { name, object_story_spec: JSON.stringify(spec) });
}

/** A JPG/PNG/MP4 from this company's own media library, with its public address. */
async function libraryMedia(client: SupabaseClient, org: string, id: unknown) {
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
