import "server-only";

import { GatewayHttpError } from "./gateway";
import type { MetaGuardContext } from "./meta-guard";
import { metaApiActor, panelCall } from "./meta-actor";
import { approveClientMetaOrganicPost, archiveClientMetaOrganicPost, createClientMetaOrganicDraft, getClientMetaOrganicOverview, publishClientMetaOrganicPost, uploadClientMetaOrganicMedia } from "@/lib/meta/organic-publishing";
import { assertOrganicPublishingAccess } from "@/lib/meta/organic-publishing-access";
import { metaFeatureLaunchPaused } from "@/lib/meta/launch-status";
import { assertPublishingWrite } from "@/lib/billing/publishing-service-access";

/** Facebook and Instagram publishing with calendar (phase 3), under the same plan and billing rules as the panel. */

async function publishingActor(context: MetaGuardContext, write: boolean) {
  const actor = await metaApiActor(context.auth, { publishing: true });
  const organizationId = context.auth.apiClient.organization_id;
  if (metaFeatureLaunchPaused) throw new GatewayHttpError(503, "publishing_paused", "Publicações Meta temporariamente indisponíveis.");
  const { entitlement } = await panelCall(() => assertOrganicPublishingAccess(context.auth.client, organizationId));
  if (!entitlement.allowed) throw new GatewayHttpError(403, "plan_without_publishing", entitlement.description);
  if (write) await panelCall(() => assertPublishingWrite({ client: context.auth.client, organizationId }));
  // Pass a server-only, single-operation resolver, never a role or user id from JSON.
  const resolvePublishingCompany = async (input:{userId:string;companyId:string}) => {
    if(input.userId!==actor.userId || input.companyId!==organizationId || actor.company.id!==organizationId)
      throw new GatewayHttpError(403,"company_mismatch","Acesso restrito ao projeto da chave.");
    return actor.company;
  };
  return { ...actor, organizationId, resolvePublishingCompany };
}

const dateParam = (value: string | null, label: string) => {
  if (value && Number.isNaN(Date.parse(value))) throw new GatewayHttpError(400, "invalid_request", `${label}: data ISO 8601.`);
  return value ?? undefined;
};

export async function listPublishingPosts(context: MetaGuardContext, params: URLSearchParams) {
  const actor = await publishingActor(context, false);
  return panelCall(() => getClientMetaOrganicOverview({ client: context.auth.client, resolvePublishingCompany:actor.resolvePublishingCompany, userId: actor.userId, organizationId: actor.organizationId, from: dateParam(params.get("from"), "from"), until: dateParam(params.get("until"), "until") }));
}

/** Draft with caption, media and optional schedule; approve to schedule, publish to post now. */
export async function createPublishingPost(context: MetaGuardContext, body: Record<string, unknown>) {
  const actor = await publishingActor(context, true);
  const post = await panelCall(() => createClientMetaOrganicDraft({
    client: context.auth.client, resolvePublishingCompany:actor.resolvePublishingCompany, userId: actor.userId, organizationId: actor.organizationId,
    title: body.title, caption: body.caption, mediaUrl: body.media_url, media: body.media, format: body.format,
    linkUrl: body.link_url, scheduledFor: body.scheduled_for, surfaces: body.surfaces,
  }));
  return { body: post, status: 201 };
}

const actions = { approve: approveClientMetaOrganicPost, publish: publishClientMetaOrganicPost, archive: archiveClientMetaOrganicPost } as const;
export async function changePublishingPost(context: MetaGuardContext, id: string, action: string) {
  if (!Object.hasOwn(actions, action)) throw new GatewayHttpError(404, "action_not_found", "Use approve, publish ou archive.");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new GatewayHttpError(404, "post_not_found", "Publicação não encontrada.");
  const actor = await publishingActor(context, action !== "archive");
  return panelCall(() => actions[action as keyof typeof actions]({ client: context.auth.client, resolvePublishingCompany:actor.resolvePublishingCompany, userId: actor.userId, organizationId: actor.organizationId, itemId: id }));
}

export const publishingMediaLimit = 100 * 1024 * 1024;
export async function uploadPublishingMedia(context: MetaGuardContext, file: { name: string; type: string; bytes: Uint8Array }) {
  const actor = await publishingActor(context, true);
  return panelCall(() => uploadClientMetaOrganicMedia({ client: context.auth.client, resolvePublishingCompany:actor.resolvePublishingCompany, userId: actor.userId, organizationId: actor.organizationId, fileName: file.name || "meta-api.jpg", contentType: file.type, bytes: file.bytes, keepFile: true }));
}
