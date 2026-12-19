import "server-only";
import { inngest } from "@/lib/inngest/client";
import { validSocialId } from "@/lib/social/insights-model";
import { uploadSocialVideo } from "@/lib/social/media";
import { missingVideoReason, readProviderContent, readProviderInsights } from "@/lib/social/provider-content";
import { approveSocialPost, reviewSocialDestinations, saveSocialDraft } from "@/lib/social/publishing";
import { composeCaptionWithHashtags, parseSocialDraft } from "@/lib/social/publishing-policy";
import { GatewayHttpError, type GatewayAuthContext } from "./gateway";
import type { IntegrationRoute } from "./integration-policy";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function invalid(): never {
  throw new GatewayHttpError(400, "invalid_request", "Verifique os identificadores e os campos do pedido do YouTube.");
}

export async function youtubeOperation(auth: GatewayAuthContext, user: string, service: IntegrationRoute,
  params: URLSearchParams, body: Record<string, unknown>, media?: Buffer) {
  const { client, apiClient: { organization_id: org } } = auth;
  if (service === "youtube") return readProviderContent(client, org, "youtube", params.get("after") ?? "");
  if (service === "youtube-insights") {
    const id = params.get("id") ?? "";
    if (!validSocialId("youtube", id)) invalid();
    const reports = await readProviderInsights(client, org, "youtube", [id], true);
    if (!Object.hasOwn(reports, id) || reports[id].unavailableReason === missingVideoReason) throw new GatewayHttpError(404, "video_missing", "Vídeo indisponível neste canal.");
    return reports[id];
  }
  if (service === "youtube-media" || service === "youtube-draft") {
    const channel = await client.from("social_connections").select("selected_account_id,status")
      .eq("organization_id", org).eq("provider", "youtube").maybeSingle();
    if (channel.error || channel.data?.status !== "connected" || !channel.data.selected_account_id)
      throw new GatewayHttpError(409, "channel_missing", "Selecione o canal desta empresa no painel.");
    if (service === "youtube-media") {
      if (!media?.length || media.subarray(4, 8).toString("ascii") !== "ftyp") invalid();
      const upload = await uploadSocialVideo(client, org, user, "youtube.mp4", media);
      return { mediaId: upload.id };
    }
    const { mediaId, title, caption, privacy, madeForKids, synthetic, paidPromotion, categoryId, tags } = body;
    if (typeof mediaId !== "string" || !uuid.test(mediaId) ||
        (paidPromotion !== undefined && typeof paidPromotion !== "boolean")) invalid();
    let draft;
    try {
      draft = parseSocialDraft({ mediaId, title, caption, targets: ["youtube"], timezone: "UTC",
        youtube: { privacy, madeForKids, synthetic, paidPromotion, categoryId, tags } });
    } catch { invalid(); }
    const post = await saveSocialDraft(client, org, user, draft);
    return { postId: post.id, revision: post.revision };
  }
  const id = service === "youtube-approve" ? body.postId : params.get("postId");
  if (typeof id !== "string" || !uuid.test(id)) invalid();
  if (service === "youtube-status") {
    const delivery = await client.from("social_deliveries").select("status,provider_id,result_url,updated_at")
      .eq("organization_id", org).eq("post_id", id).eq("target", "youtube").maybeSingle();
    if (delivery.error || !delivery.data) throw new GatewayHttpError(404, "delivery_missing", "Entrega não encontrada.");
    return delivery.data;
  }
  const post = await client.from("social_posts").select("draft,revision,state")
    .eq("organization_id", org).eq("id", id).maybeSingle();
  const draft = post.data?.draft;
  if (post.error || post.data?.state !== "draft" || !Array.isArray(draft?.targets) ||
      draft.targets.length !== 1 || draft.targets[0] !== "youtube")
    throw new GatewayHttpError(409, "draft_unavailable", "Selecione um rascunho exclusivo do YouTube desta empresa.");
  const revision = post.data.revision;
  if (service === "youtube-review") {
    const destinations = await reviewSocialDestinations(client, org, id);
    const channel = destinations[0];
    if (destinations.length !== 1 || channel?.target !== "youtube") invalid();
    return { postId: id, revision, channel, title: draft.titles?.youtube ?? draft.title, caption: draft.captions?.youtube ?? composeCaptionWithHashtags(draft.caption, draft.hashtags),
      mediaId: draft.mediaIds?.youtube ?? draft.mediaId, youtube: draft.youtube };
  }
  if (service !== "youtube-approve" || !Number.isInteger(body.revision) ||
      typeof body.accountId !== "string" || !body.accountId || typeof body.connectionId !== "string" ||
      !uuid.test(body.connectionId) || body.confirm !== true ||
      (body.scheduledFor !== undefined && (typeof body.scheduledFor !== "string" ||
       !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(body.scheduledFor)))) invalid();
  if (revision !== body.revision) throw new GatewayHttpError(409, "revision_changed", "Revise novamente o vídeo e o canal.");
  // The same revision and exact channel must still match in the panel's atomic approval flow.
  const accounts = [{ target: "youtube", accountId: body.accountId, connectionId: body.connectionId }];
  await approveSocialPost(client, org, user, id, revision, body.scheduledFor, accounts);
  try { await inngest.send({ name: "connectyhub/social.delivery.requested", data: {} }); }
  catch { /* The normal scheduled worker also picks up approved deliveries. */ }
  return { postId: id, state: body.scheduledFor ? "scheduled" : "queued" };
}
