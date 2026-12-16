import "server-only";

import { GatewayHttpError } from "./gateway";
import type { MetaGuardContext } from "./meta-guard";
import { metaApiActor, panelCall } from "./meta-actor";
import { inboxGraph, loadInboxContext, readInboxComments, readInboxPosts, verifyCommentTarget } from "@/lib/meta/inbox-content";
import { sendInboxReply } from "@/lib/meta/inbox-reply";

/** Messenger / Instagram Direct conversations and Facebook / Instagram comments (phase 2). */

const directChannels = ["instagram_direct", "facebook_messenger"] as const;
const org = (context: MetaGuardContext) => context.auth.apiClient.organization_id;
const network = (value: string | null) => {
  if (value !== "instagram" && value !== "facebook") throw new GatewayHttpError(400, "invalid_request", "network: instagram ou facebook.");
  return value;
};
const cursor = (value: string | null) => {
  if (value && (value.length > 3000 || !/^[A-Za-z0-9_=%-]+$/.test(value))) throw new GatewayHttpError(400, "invalid_request", "Cursor inválido.");
  return value ?? "";
};

export async function listConversations(context: MetaGuardContext, params: URLSearchParams) {
  const channel = params.get("channel");
  if (channel && !(directChannels as readonly string[]).includes(channel)) throw new GatewayHttpError(400, "invalid_request", "channel: instagram_direct ou facebook_messenger.");
  const before = params.get("before");
  if (before && Number.isNaN(Date.parse(before))) throw new GatewayHttpError(400, "invalid_request", "before: data ISO 8601.");
  let query = context.auth.client.from("conversations").select("id,lead_id,channel,last_message_preview,last_message_at,status,metadata")
    .eq("organization_id", org(context)).eq("provider", "meta").in("channel", channel ? [channel] : [...directChannels]);
  if (before) query = query.lt("last_message_at", before);
  const result = await query.order("last_message_at", { ascending: false }).limit(50);
  if (result.error) throw new GatewayHttpError(503, "inbox_unavailable", "Não foi possível consultar as conversas.");
  const rows = result.data ?? [];
  return {
    data: rows.map(({ metadata, ...row }) => ({
      ...row,
      contact: { id: typeof metadata?.external_user_id === "string" ? metadata.external_user_id : null, username: typeof metadata?.external_username === "string" ? metadata.external_username : null },
      blocked: (metadata?.human_intervention as { reason?: string } | undefined)?.reason === "social_blocked",
    })),
    next_before: rows.length === 50 ? rows[rows.length - 1].last_message_at : null,
  };
}

async function ownedConversation(context: MetaGuardContext, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new GatewayHttpError(404, "conversation_not_found", "Conversa não encontrada.");
  const owned = await context.auth.client.from("conversations").select("id,channel").eq("organization_id", org(context)).eq("provider", "meta").eq("id", id).in("channel", [...directChannels]).maybeSingle();
  if (owned.error) throw new GatewayHttpError(503, "inbox_unavailable", "Não foi possível consultar a conversa.");
  if (!owned.data) throw new GatewayHttpError(404, "conversation_not_found", "Conversa não encontrada.");
  return owned.data;
}

export async function conversationMessages(context: MetaGuardContext, id: string) {
  await ownedConversation(context, id);
  const history = await context.auth.client.from("conversation_messages").select("id,direction,text_content,message_type,occurred_at,payload")
    .eq("organization_id", org(context)).eq("conversation_id", id).order("occurred_at", { ascending: false }).limit(100);
  if (history.error) throw new GatewayHttpError(503, "inbox_unavailable", "Não foi possível consultar as mensagens.");
  return {
    data: (history.data ?? []).reverse().map(({ payload, ...message }) => ({
      ...message,
      delivery_status: payload?.manual_inbox_reply === true ? payload.delivery_status ?? null : null,
    })),
  };
}

/** Same rules as the panel: 24-hour window, plan, billing, blocked conversations and the review gate. */
export async function replyConversation(context: MetaGuardContext, id: string, body: Record<string, unknown>) {
  await ownedConversation(context, id);
  const { userId, company } = await metaApiActor(context.auth);
  return panelCall(() => sendInboxReply({ client: context.auth.client, company, userId, requestId: context.operationId, text: body.text, conversationId: id }));
}

export async function listPosts(context: MetaGuardContext, params: URLSearchParams) {
  const ctx = await panelCall(() => loadInboxContext(context.auth.client, org(context)));
  return panelCall(() => readInboxPosts(ctx, network(params.get("network")), cursor(params.get("after"))));
}

/** Comments carry a comment_token (valid for 2 hours) used to reply, hide or delete. */
export async function listComments(context: MetaGuardContext, postId: string, params: URLSearchParams) {
  const ctx = await panelCall(() => loadInboxContext(context.auth.client, org(context)));
  const data = await panelCall(() => readInboxComments(ctx, network(params.get("network")), postId, cursor(params.get("after")), params.get("parent_token") ?? ""));
  const rename = (comment: (typeof data.comments)[number]): Record<string, unknown> => ({
    id: comment.id, text: comment.text, author: comment.author, timestamp: comment.timestamp, comment_token: comment.replyToken,
    replies: comment.replies.map(rename), replies_after: comment.repliesAfter,
  });
  return { post: data.post, data: data.comments.map(rename), after: data.after };
}

export async function replyComment(context: MetaGuardContext, body: Record<string, unknown>) {
  if (typeof body.comment_token !== "string") throw new GatewayHttpError(400, "invalid_request", "Informe comment_token (de GET /posts/{id}/comments).");
  const { userId, company } = await metaApiActor(context.auth);
  return panelCall(() => sendInboxReply({ client: context.auth.client, company, userId, requestId: context.operationId, text: body.text, commentToken: body.comment_token as string }));
}

const moderation = ["hide", "unhide", "delete"] as const;
/** Hides, shows again or deletes a comment on the company's own post. Deleting cannot be undone. */
export async function moderateComment(context: MetaGuardContext, body: Record<string, unknown>) {
  const action = body.action;
  if (!(moderation as readonly unknown[]).includes(action)) throw new GatewayHttpError(400, "invalid_request", "action: hide, unhide ou delete.");
  if (typeof body.comment_token !== "string") throw new GatewayHttpError(400, "invalid_request", "Informe comment_token (de GET /posts/{id}/comments).");
  await metaApiActor(context.auth);
  const ctx = await panelCall(() => loadInboxContext(context.auth.client, org(context)));
  const target = await panelCall(async () => verifyCommentTarget(ctx, body.comment_token as string));
  if (action === "delete") await panelCall(() => inboxGraph(ctx, target.network, target.comment, {}, "DELETE"));
  else {
    const hidden = action === "hide" ? "true" : "false";
    await panelCall(() => inboxGraph(ctx, target.network, target.comment, target.network === "instagram" ? { hide: hidden } : { is_hidden: hidden }, "POST"));
  }
  return { comment_id: target.comment, action };
}
