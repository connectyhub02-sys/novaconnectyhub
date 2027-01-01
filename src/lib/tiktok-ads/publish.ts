import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { libraryMedia, scannedPhone } from "@/lib/meta/expanded-ads";
import { callToAction, identityOf } from "./assets";
import { auditTikTokAds, rows, TikTokAdsError, type TikTokAdsContext } from "./client";
import { blockedAccount, readAccount, readRegions } from "./manager";
import { accountState } from "./model";
import { adBody, campaignBody, groupBody, normalizePlan, planProblems, planTotal, tiktokName, type CampaignPlan, type ReadyMedia } from "./plan";

const table = "tiktok_ads_campaigns", uuid = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i, s = (v: unknown) => v === undefined || v === null ? "" : String(v), now = () => new Date().toISOString();
type Progress = { plan?: string; /** Names this attempt: the same one is kept until the plan changes. */ start?: string; groupStart?: string; cta?: string; media?: Record<string, { videoId: string; cover?: string }>; campaignId?: string; groupId?: string; adId?: string };
export type StoredCampaign = { id: string; name: string; kind: string; plan: CampaignPlan; status: string; tiktok_campaign_id: string | null; error_message: string | null; updated_at: string };
export async function listDrafts(client: SupabaseClient, organizationId: string): Promise<StoredCampaign[]> {
  const r = await client.from(table).select("id,name,kind,plan,status,tiktok_campaign_id,error_message,updated_at").eq("organization_id", organizationId).is("archived_at", null).neq("status", "published").order("updated_at", { ascending: false }).limit(100);
  if (r.error) throw Error("Não foi possível abrir os rascunhos."); return (r.data ?? []).map(x => ({ ...x, plan: normalizePlan(x.plan) })) as StoredCampaign[];
}
/** Keeps what was written so far. Nothing goes to TikTok. */
export async function saveDraft(ctx: Pick<TikTokAdsContext, "client" | "organizationId" | "advertiserId">, actorId: string, id: string, raw: unknown) {
  if (!uuid.test(id)) throw Error("Rascunho inválido.");
  const plan = normalizePlan(raw), old = await ctx.client.from(table).select("id,status").eq("id", id).eq("organization_id", ctx.organizationId).maybeSingle();
  if (old.data && !["draft", "failed"].includes(old.data.status)) throw Error("Esta campanha já foi enviada ao TikTok.");
  const values = { name: plan.name || "Campanha sem nome", kind: plan.kind, plan, status: "draft", error_message: null, advertiser_id: ctx.advertiserId, updated_at: now() };
  const r = old.data ? await ctx.client.from(table).update(values).eq("id", id).eq("organization_id", ctx.organizationId).in("status", ["draft", "failed"]).select("id").maybeSingle() : await ctx.client.from(table).insert({ id, organization_id: ctx.organizationId, created_by: actorId, ...values }).select("id").maybeSingle();
  if (r.error || !r.data) throw Error("Não foi possível salvar o rascunho."); return { id, problems: planProblems(plan) };
}
export async function archiveDraft(client: SupabaseClient, organizationId: string, id: string) {
  const r = uuid.test(id) ? await client.from(table).update({ archived_at: now() }).eq("id", id).eq("organization_id", organizationId).in("status", ["draft", "failed"]).select("id").maybeSingle() : null; if (!r?.data) throw Error("Rascunho não encontrado."); return { ok: true };
}
/** What can be checked before sending. TikTok itself only reviews after the campaign exists. */
export async function checkCampaign(ctx: TikTokAdsContext, raw: unknown) {
  const plan = normalizePlan(raw), problems = planProblems(plan); if (problems.length) return { ok: false, problems };
  const tests = await Promise.allSettled([
    readAccount(ctx).then(a => { if (blockedAccount(a.status)) throw Error(`A conta de anúncios está ${accountState(a.status).label.toLowerCase()} no TikTok.`); if (a.currency !== "BRL") throw Error(`A conta de anúncios usa ${a.currency}. Este painel cria campanhas em reais.`); }),
    identityOf(ctx, plan.identityId).then(i => { if (!i.push && plan.media.some(m => m.kind === "library")) throw Error("Este perfil só permite anunciar publicações que já estão nele."); if (!i.pull && plan.media.some(m => m.kind === "post")) throw Error("Este perfil não liberou as publicações dele para anúncio."); }),
    ...(plan.kind === "whatsapp" ? [scannedPhone(ctx.client, ctx.organizationId, plan.whatsappId).then(p => { if (!p.startsWith("55")) throw Error("Por aqui, o anúncio aceita número de WhatsApp do Brasil."); })] : []),
    ...plan.media.filter(m => m.kind === "library").map(m => libraryMedia(ctx.client, ctx.organizationId, m.id).then(f => { if (!f.contentType.startsWith("video/")) throw Error(`"${m.name || "Um item"}" não é vídeo. Anúncio no TikTok precisa de vídeo.`); })),
  ]);
  const found = tests.flatMap(t => t.status === "rejected" ? [t.reason instanceof Error ? t.reason.message : "Falha ao conferir."] : []); return { ok: !found.length, problems: [...new Set(found)] };
}
/** The same request always carries the same number, so TikTok never creates it twice when an answer is lost. */
export const requestNumber = (id: string, step: string, body: unknown) => (BigInt(`0x${createHash("sha256").update(JSON.stringify([id, step, body])).digest("hex").slice(0, 16)}`) >> BigInt(2)).toString();
async function prepareVideo(ctx: TikTokAdsContext, id: string, name: string, known: { videoId: string; cover?: string } | undefined, keep: (v: { videoId: string; cover?: string }) => Promise<void>, wait: (ms: number) => Promise<void>) {
  let video = known;
  if (!video) { const file = await libraryMedia(ctx.client, ctx.organizationId, id), sent = await ctx.post("file/video/ad/upload", { upload_type: "UPLOAD_BY_URL", video_url: file.url, file_name: `${id}-${Date.now()}.mp4`, flaw_detect: false }) as unknown, made = (Array.isArray(sent) ? rows(sent) : rows((sent as { list?: unknown }).list).concat(sent as Record<string, unknown>)).find(v => v.video_id); if (!made) throw Error(`O TikTok não recebeu o vídeo "${name || "escolhido"}".`); video = { videoId: s(made.video_id) }; await keep(video); }
  // The cover is taken by TikTok from the video itself, and is ready a few seconds after the upload.
  for (let turn = 0; !video.cover; turn++) {
    const cover: string = await ctx.get("file/video/suggestcover", { video_id: video.videoId, poster_number: 3 }).then(d => s(rows(d.list)[0]?.id)).catch(e => { if (turn >= 11) throw e; return ""; });
    if (cover) { video = { ...video, cover }; await keep(video); } else { if (turn >= 11) throw Error(`O TikTok ainda está preparando o vídeo "${name || "escolhido"}". Toque em Publicar de novo em um minuto.`); await wait(4000); }
  }
  return video as { videoId: string; cover: string };
}
/** Creates the campaign at TikTok, step by step, and turns it on only when everything exists. A new attempt continues from where it stopped. */
export async function publishCampaign(ctx: TikTokAdsContext, actorId: string, id: string, raw: unknown, confirmedDaily: number, wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms))) {
  if (!uuid.test(id)) throw Error("Campanha inválida."); const plan = normalizePlan(raw);
  if (Math.abs(confirmedDaily - plan.daily) > 0.001) throw Error("Confirme a verba por dia antes de publicar.");
  const mine = () => ctx.client.from(table), row = await mine().select("status,tiktok_campaign_id,advertiser_id,progress,plan").eq("id", id).eq("organization_id", ctx.organizationId).maybeSingle(); if (row.error) throw Error("Não foi possível abrir a campanha.");
  if (row.data?.status === "published") return { id, campaignId: row.data.tiktok_campaign_id, already: true };
  if (row.data && row.data.advertiser_id !== ctx.advertiserId && row.data.status !== "draft") throw Error("Esta campanha estava sendo enviada para outra conta de anúncios do TikTok. Volte para aquela conta para continuar.");
  const check = await checkCampaign(ctx, plan); if (!check.ok) throw Error(check.problems[0]);
  if (!row.data || ["draft", "failed"].includes(row.data.status)) await saveDraft(ctx, actorId, id, plan);
  else if (JSON.stringify(normalizePlan(row.data.plan)) !== JSON.stringify(plan)) throw Error("O último envio ainda não foi confirmado. Publique de novo sem mudar a campanha para conferir.");
  const claim = await mine().update({ status: "publishing", plan, updated_at: now() }).eq("id", id).eq("organization_id", ctx.organizationId).or(`status.in.(draft,failed,uncertain),and(status.eq.publishing,updated_at.lt.${new Date(Date.now() - 360000).toISOString()})`).select("id").maybeSingle();
  if (!claim.data) throw Object.assign(Error("Esta campanha está sendo enviada agora. Aguarde um instante."), { uncertain: true });
  let p = (row.data?.progress ?? {}) as Progress; const fingerprint = createHash("sha256").update(JSON.stringify(plan)).digest("hex");
  const keep = async (patch: Progress) => { p = { ...p, ...patch }; const r = await mine().update({ progress: p, updated_at: now() }).eq("id", id).eq("organization_id", ctx.organizationId).select("id").maybeSingle(); if (r.error || !r.data) throw Object.assign(Error("Não foi possível guardar o andamento. Toque em Publicar de novo para continuar."), { uncertain: true }); };
  const create = async (path: string, step: string, body: Record<string, unknown>, field: string) => { const made = s((await ctx.post(path, { ...body, request_id: requestNumber(id, `${step}:${p.start}`, body) }))[field]); if (!made) throw new TikTokAdsError("O TikTok respondeu sem confirmar a criação.", 0, false); return made; };
  try {
    if (p.plan !== fingerprint) {
      // Corrected after a refusal: what was created before is still paused and empty, so it gives way to the new one.
      if (p.campaignId) await ctx.post("smart_plus/campaign/status/update", { campaign_ids: [p.campaignId], operation_status: "DELETE" }).catch(() => undefined);
      await keep({ plan: fingerprint, start: now(), groupStart: undefined, campaignId: undefined, groupId: undefined, adId: undefined });
    }
    const identity = await identityOf(ctx, plan.identityId), ready: ReadyMedia[] = [];
    for (const m of plan.media) ready.push(m.kind === "post" ? { kind: "post", id: m.id, photo: false } : { kind: "library", ...await prepareVideo(ctx, m.id, m.name, p.media?.[m.id], v => keep({ media: { ...p.media, [m.id]: v } }), wait) });
    if (!p.cta) await keep({ cta: await callToAction(ctx, plan.kind) });
    if (!p.campaignId) await keep({ campaignId: await create("smart_plus/campaign/create", "campaign", campaignBody(plan, id), "campaign_id") });
    if (!p.groupId) {
      const country = plan.places.length ? "" : (await readRegions(ctx)).find(r => r.level === "COUNTRY")?.id ?? "", phone = plan.kind === "whatsapp" ? await scannedPhone(ctx.client, ctx.organizationId, plan.whatsappId) : ""; if (!plan.places.length && !country) throw Error("O TikTok não informou o Brasil entre os lugares desta conta.");
      // A little ahead of now, because TikTok refuses a start that is already in the past.
      // Kept until TikTok answers: with the same start, a repeated request is recognized as the same one.
      if (!p.groupStart) await keep({ groupStart: new Date(Date.now() + 300000).toISOString() });
      await keep({ groupId: await create("smart_plus/adgroup/create", "group", groupBody(plan, { campaignId: p.campaignId!, start: new Date(p.groupStart!), country, phone }), "adgroup_id") });
    }
    if (!p.adId) await keep({ adId: await create("smart_plus/ad/create", "ad", adBody(plan, { groupId: p.groupId!, identity, cta: p.cta!, media: ready }), "smart_plus_ad_id") });
    await ctx.post("smart_plus/campaign/status/update", { campaign_ids: [p.campaignId], operation_status: "ENABLE" });
    const campaignId = p.campaignId!;
    await mine().update({ status: "published", tiktok_campaign_id: campaignId, error_message: null, published_at: now(), updated_at: now() }).eq("id", id).eq("organization_id", ctx.organizationId);
    // The form was offered as "the lead goes to the CRM", so the import is on from the first lead.
    if (plan.kind === "form") await ctx.client.from("tiktok_ads_settings").upsert({ organization_id: ctx.organizationId, leads_enabled: true, updated_by: actorId, updated_at: now() }, { onConflict: "organization_id" });
    await auditTikTokAds(ctx, actorId, "campaign_publish", { campaign_id: campaignId, name: tiktokName(plan, id), kind: plan.kind, daily: plan.daily, days: plan.days, total: planTotal(plan) });
    return { id, campaignId, already: false };
  } catch (e) {
    const definitive = e instanceof TikTokAdsError ? e.definitive : !(e as { uncertain?: boolean })?.uncertain;
    if (definitive && p.groupStart && !p.groupId) await keep({ groupStart: undefined }).catch(() => undefined);
    await mine().update({ status: definitive ? "failed" : "uncertain", error_message: (e instanceof Error ? e.message : "Falha ao publicar.").slice(0, 500), updated_at: now() }).eq("id", id).eq("organization_id", ctx.organizationId); throw e;
  }
}
