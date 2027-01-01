import "server-only";
import { commentButtonUrl } from "@/lib/social/comment-links";
import { storedCommentAutomation } from "./comment-automations";
import { assertPublishingContract } from "@/lib/billing/publishing-service-access";

import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveMetaSocialChannelsEntitlement } from "@/lib/billing/plan-entitlements";
import { getOrganizationBillingAccess } from "@/lib/billing/trial";
import {
  fetchMetaPageAccessToken,
  loadMetaGuidedOAuthConfig,
} from "@/lib/client-os/guided-oauth";
import { inngest } from "@/lib/inngest/client";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { createServiceClient } from "@/lib/supabase/service";
import type { WhatsappBehaviorConfig } from "@/lib/whatsapp/agent-behavior";
import { type DeliveryPart,deliveryPlan, interactiveMessage, renderSocialVoice } from "./private-delivery";
import { privateReplyParts, typingDelayMs } from "./private-conversation";
import { assertMetaAutomaticSendAllowed } from "./social-auto-send-guard";
import { assertSocialProductsAllowed } from "./social-product-compliance";
import { appendMetaDispatchAudit } from "./social-dispatch-audit";
import {
  evaluateMetaSocialDispatchReadiness,
  normalizeMetaSocialDispatchLiveActivation,
  readMetaSocialGrantedPermissions,
  resolveMetaSocialDispatchTarget,
  resolveMetaSocialDispatchMode,
  type MetaSocialDispatchLiveActivationSnapshot,
  type MetaSocialDispatchTarget,
} from "./social-dispatch-policy";
import {
  isMetaSocialChannel,
  type MetaSocialChannel,
} from "./social-agent-policy";

type JsonRecord = Record<string, unknown>;

type AgentRunRow = {
  id: string;
  agent_id: string;
  organization_id: string | null;
  run_status: string | null;
  trigger_source: string | null;
  input_summary: string | null;
  output_summary: string | null;
  metadata: JsonRecord | null;
  created_at: string | null;
};

type CredentialRow = {
  env_name: string | null;
  encrypted_value: string | null;
};

type OrganizationIntegrationRow = {
  id: string;
  scopes: string[] | null;
  metadata: JsonRecord | null;
};

type MetaDispatchCredentials = {
  accessToken: string | null;
  pageAccessToken: string | null;
  pageId: string | null;
  instagramBusinessId: string | null;
  graphVersion: string;
  appSecret: string;
  integrationId: string | null;
  credentialSource: "page_token" | "user_token" | "missing";
  grantedPermissions: string[];
  liveActivation: MetaSocialDispatchLiveActivationSnapshot;
};

type GraphSendResult = {
  ok: boolean;
  httpStatus: number;
  data: unknown;
  endpoint: string;
  targetKind: MetaSocialDispatchTarget["kind"];
};

export const metaSocialDispatchRequestedEventName =
  "connectyhub/meta.social.dispatch.requested" as const;

const dispatchableMetaStatuses = new Set(["pending_adapter", "failed"]);

export async function enqueueApprovedMetaSocialDispatch(input: {
  client: SupabaseClient;
  runId: string;
  metadata: JsonRecord;
}) {
  await inngest
    .send({
      name: metaSocialDispatchRequestedEventName,
      data: {
        runId: input.runId,
      },
    })
    .catch(async (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Falha ao disparar Inngest.";
      await input.client
        .from("agent_runs")
        .update({
          metadata: appendMetaDispatchAudit(
            {
              ...input.metadata,
              meta_dispatch_inngest_error: message,
              meta_dispatch_inngest_failed_at: new Date().toISOString(),
            },
            {
              type: "dispatch_enqueue_failed",
              status:
                readString(input.metadata.meta_dispatch_status) ??
                "pending_adapter",
              message,
            },
          ),
        })
        .eq("id", input.runId);
    });
}

export async function processApprovedMetaSocialDispatch(input: {
  runId: string;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const run = await loadAgentRun(client, input.runId);

  if (!run) {
    return { status: "skipped", reason: "missing_run", runId: input.runId };
  }

  const metadata = readRecord(run.metadata) ?? {};
  const dispatchStatus = readString(metadata.meta_dispatch_status);

  if (dispatchStatus === "sent") {
    return { status: "skipped", reason: "already_sent", runId: run.id };
  }

  if (
    run.run_status !== "completed" ||
    metadata.ready_for_meta_dispatch !== true
  ) {
    return { status: "skipped", reason: "not_ready", runId: run.id };
  }

  if (dispatchStatus && !dispatchableMetaStatuses.has(dispatchStatus)) {
    return {
      status: "skipped",
      reason: `dispatch_${dispatchStatus}`,
      runId: run.id,
    };
  }

  const channel = readMetaSocialChannel(metadata.channel);
  const organizationId = run.organization_id;
  const approvedText = readString(metadata.social_approved_reply_text);

  if (!organizationId || !channel || !approvedText) {
    await markDispatchFailed(
      client,
      run,
      "Run Meta aprovado sem organizacao, canal ou texto.",
    );
    return {
      status: "failed",
      reason: "missing_dispatch_context",
      runId: run.id,
    };
  }

  const entitlement = await loadMetaSocialChannelsEntitlement(
    client,
    organizationId,
  );

  if (!entitlement.allowed) {
    await markDispatchPlanBlocked(client, run, entitlement.description);
    return {
      status: "blocked",
      reason: "plan_blocked",
      runId: run.id,
      channel,
    };
  }

  const startedAt = new Date().toISOString();
  const accepted: string[] = [];
  const workingMetadata = appendMetaDispatchAudit(
    {
      ...metadata,
      meta_dispatch_status: "sending",
      meta_dispatch_started_at: startedAt,
      meta_dispatch_attempt_count:
        readNumber(metadata.meta_dispatch_attempt_count) + 1,
    },
    {
      at: startedAt,
      type: "dispatch_started",
      status: "sending",
    },
  );

  let claim = client
    .from("agent_runs")
    .update({ metadata: workingMetadata })
    .eq("id", run.id)
    .eq("run_status", "completed");
  claim = dispatchStatus
    ? claim.eq("metadata->>meta_dispatch_status", dispatchStatus)
    : claim.is("metadata->>meta_dispatch_status", null);
  const claimed = await claim.select("id").maybeSingle();
  if (claimed.error) throw new Error("Falha ao reservar envio social.");
  if (!claimed.data)
    return { status: "skipped", reason: "already_claimed", runId: run.id };

  try {
    const credentials = await loadMetaDispatchCredentials(
      client,
      organizationId,
    );
    if (channel === "instagram_direct" || channel === "facebook_messenger") {
      const thread = await client.from("conversations").select("metadata")
        .eq("organization_id", organizationId).eq("id",readString(metadata.conversationId) ?? "")
        .eq("provider","meta").eq("channel",channel).maybeSingle();
      if (thread.error || !thread.data || thread.data.metadata?.human_intervention?.reason === "social_blocked")
        throw new Error("Conversa bloqueada ou indisponível no Atendimento.");
    }
    const channelConfig: JsonRecord =
      metadata.social_approval_source === "agent_channel_configuration" || Boolean(metadata.comment_automation) || Boolean(metadata.social_follow_up)
        ? {
            ...(await assertMetaAutomaticSendAllowed({
              client,
              organizationId,
              agentId: run.agent_id,
              conversationId: readString(metadata.conversationId),
              channel,
              automation: metadata.comment_automation,
              automationPart: metadata.comment_automation_part,
              followUpMetadata: metadata.social_follow_up ? metadata : undefined,
              preparing: !["comment_automation", "social_follow_up"].includes(String(metadata.social_approval_source)) && Boolean(metadata.comment_automation || metadata.social_follow_up),
            })),
          }
        : (readRecord(metadata.channel_config) ?? {});
    const fallbackExternalAccountId = readString(metadata.externalAccountId);
    const currentAsset = channel.startsWith("facebook") ? credentials.pageId : credentials.instagramBusinessId;
    if (fallbackExternalAccountId && currentAsset !== fallbackExternalAccountId)
      throw new Error("O perfil conectado mudou. Confira a origem da conversa antes de responder.");
    const fallbackPageId = channel.startsWith("facebook")
      ? fallbackExternalAccountId
      : null;
    const fallbackInstagramBusinessId = channel.startsWith("instagram")
      ? fallbackExternalAccountId
      : null;
    const automation = storedCommentAutomation(metadata.comment_automation, metadata.comment_automation_part);
    const target = resolveMetaSocialDispatchTarget({
      channel,
      pageId: credentials.pageId ?? fallbackPageId,
      instagramBusinessId:
        credentials.instagramBusinessId ?? fallbackInstagramBusinessId,
      externalUserId: readString(metadata.externalUserId),
      sourceCommentId: readString(metadata.sourceCommentId),
      text: approvedText,
      button: automation?.buttonUrl ? { title: automation.buttonTitle, url: automation.action === "private_message" ? await commentButtonUrl(client, { org: organizationId, agentId: run.agent_id, rule: automation, leadId: readString(metadata.leadId), conversationId: readString(metadata.conversationId) }) : automation.buttonUrl } : undefined,
      allowPrivateReplies: readBoolean(
        channelConfig.allowPrivateReplies ??
          channelConfig.allow_private_replies,
      ),
      allowPublicReplies: readBoolean(
        channelConfig.allowPublicReplies ?? channelConfig.allow_public_replies,
      ),
    });
    const dispatchMode = resolveMetaSocialDispatchMode(undefined, organizationId);
    const readiness = evaluateMetaSocialDispatchReadiness({
      channel,
      target,
      mode: dispatchMode,
      grantedPermissions: credentials.grantedPermissions,
      liveActivation: credentials.liveActivation,
      occurredAt: readString(metadata.occurredAt),
    });

    if (!readiness.ok) {
      await markDispatchBlocked(client, {
        run,
        metadata: workingMetadata,
        readiness,
        target,
      });

      return {
        status: "blocked",
        runId: run.id,
        channel,
        targetKind: target.kind,
        reason: readiness.reason,
      };
    }

    const token = credentials.pageAccessToken ?? credentials.accessToken;

    if (!token) {
      throw new Error("Token Meta ausente para envio social.");
    }

    await assertPublishingContract(organizationId, client);
    await assertSocialProductsAllowed(client,organizationId,metadata,approvedText);
    const direct = target.kind === "direct_message" && metadata.social_approval_source === "agent_channel_configuration"
      && !metadata.comment_automation && !metadata.social_follow_up;
    const conversationId = readString(metadata.conversationId);
    if ((metadata.private_whatsapp_instance || metadata.private_receipt || metadata.private_order || metadata.private_quote) && (!direct || !conversationId || !channelConfig.behavior))
      throw Error("Operação de venda fora do atendimento privado original.");
    const behavior=direct?channelConfig.behavior as WhatsappBehaviorConfig|undefined:undefined;
    const {parts,buttons,mid,quote,reaction}=behavior && conversationId
      ?await deliveryPlan(client,{org:organizationId,conversationId,runId:run.id,agentId:run.agent_id,meta:metadata,text:approvedText,behavior})
      :{parts:privateReplyParts(approvedText,direct && metadata.social_split_messages===true)
        .map((text):DeliveryPart=>({text,buttons:false,delay:typingDelayMs(text),audio:false,spoken:""})),buttons:[],mid:null,quote:false,reaction:null};
    const check=async()=>{
      const current=await assertMetaAutomaticSendAllowed({client, organizationId, agentId:run.agent_id, conversationId, channel});
      if(metadata.private_receipt || metadata.private_order) {
        const {validateCommerceSend}=await import("./private-checkout");
        await validateCommerceSend(client,organizationId,metadata,run.agent_id,run.id);
      }
      if(behavior && JSON.stringify(current.behavior)!==JSON.stringify(behavior))
        throw Error("As preferências do agente mudaram.");
      const latest=await client.from("conversation_messages").select("id")
        .eq("organization_id",organizationId).eq("conversation_id",conversationId)
        .eq("direction","inbound").order("occurred_at",{ascending:false})
        .order("created_at",{ascending:false}).limit(1).maybeSingle();
      if(latest.error || !latest.data || latest.data.id!==metadata.messageId)
        throw Error("Uma mensagem mais recente interrompeu a sequência.");
    };
    const signal=async(action:"typing_on"|"typing_off"|"mark_seen")=>{
      if(!direct || target.contentType!=="json")return;
      await sendMetaGraphRequest({credentials,target,token,action}).catch(()=>null);
    };
    if(behavior?.markAsRead)await signal("mark_seen");
    if(mid && reaction && target.contentType==="json"){
      await check();
      await sendMetaGraphRequest({credentials,target,token,action:"react",reaction:{message_id:mid,reaction:String(reaction)}}).catch(()=>null);
    }
    let fallbacks=0;
    let audioSent=0;
    let last: { graph: GraphSendResult; providerMessageId: string; outboundMessage: { id: string } } | undefined;
    for (const [index, part] of parts.entries()) {
      const {text}=part;
      let audio:Awaited<ReturnType<typeof renderSocialVoice>>|null=null;
      const started=Date.now();
      if(part.audio && part.spoken && behavior && conversationId){
        await check();
        audio=await renderSocialVoice(client,behavior,{org:organizationId,agentId:run.agent_id,runId:run.id,conversationId,
          leadId:readString(metadata.leadId),channel,index,total:parts.filter(p=>p.audio).length,spoken:part.spoken,
          internal:channelConfig.internal===true,createdAt:run.created_at}).catch(()=>null);
      }
      const typing=direct && !audio && !part.photo;
      const message=part.photo?{attachment:{type:"image",payload:{url:part.photo}}}:audio?{attachment:{type:"audio",payload:{url:audio.url}}}:
        part.buttons?interactiveMessage(text,buttons):{text};
      const partTarget=direct && target.contentType==="json"?{...target,body:{...target.body,message,...(quote && mid && !index?{reply_to:{mid}}:{})}}:target;
      if(typing)await signal("typing_on");
      let graph:GraphSendResult;
      let fallback=part.audio&&!audio;
      try {
        if(direct){
          await new Promise(resolve=>setTimeout(resolve,Math.max(0,part.delay-(audio?Date.now()-started:0))));
          await check();
        }
        graph=await sendMetaGraphRequest({credentials,target:partTarget,token});
        // Only fall back on explicit format rejection. Never retry a timeout or ambiguous result.
        if(!metadata.private_order && (audio||part.buttons||quote&&mid&&!index) && graph.httpStatus===400 && readRecord(readRecord(graph.data)?.error)?.code===100 &&
          !readProviderMessageId(graph.data) && target.contentType==="json"){
          await check();
          const fallbackText=part.buttons && part.productIds?.length
            ? text+"\n"+buttons.map(button=>button.title+": "+button.url).join("\n")
            : metadata.private_whatsapp_instance && part.buttons && typeof buttons[0]?.url==="string"
              ? text+"\n"+buttons[0].url:text;
          graph=await sendMetaGraphRequest({credentials,token,target:{...target,body:{...target.body,message:{text:fallbackText}}}});
          fallback=true;
          audio=null;
        }
      }finally{
        if(typing)await signal("typing_off");
      }
      if (!graph.ok) throw new Error(readGraphError(graph.data) ?? `Meta Graph API retornou HTTP ${graph.httpStatus}.`);
      const providerMessageId = readProviderMessageId(graph.data) ?? ["meta", target.kind, run.id, index].join(":");
      accepted.push(providerMessageId);
      if(audio)audioSent++;
      if(fallback)fallbacks++;
      const outboundMessage = await insertOutboundMessage(client, {
        organizationId, conversationId, leadId: readString(metadata.leadId),
        providerChatId: readString(metadata.providerChatId), providerMessageId, text,
        runId: run.id, target: partTarget, graph, agentId: run.agent_id,
        agentName: readString(metadata.social_agent_name),
        audio, photo:part.photo,fallback, productIds:part.productIds, labels:part.buttons&&!fallback?buttons.map(button=>String(button.title)):[],
      });
      await updateConversationAfterDispatch(client, {
        organizationId, conversationId, text, occurredAt: outboundMessage.occurredAt,
      });
      last = { graph, providerMessageId, outboundMessage };
    }
    if (!last) throw new Error("Resposta sem conteúdo.");
    const { graph, providerMessageId, outboundMessage } = last;
    const sentAt = new Date().toISOString();
    await client
      .from("agent_runs")
      .update({
        error_message: null,
        metadata: appendMetaDispatchAudit(
          {
            ...workingMetadata,
            meta_dispatch_status: "sent",
            meta_dispatch_provider_message_ids: accepted,
            ...(behavior?.qualityMetrics?{social_quality:{parts:accepted.length,audio:audioSent,
              textFallbacks:fallbacks,buttons:buttons.length,elapsedMs:Date.now()-Date.parse(startedAt),
              repeatedGreeting:/\b(oi|olá)[!. ,].*\b(oi|olá)[!. ,]/i.test(approvedText)}}:{}),
            meta_dispatched_at: sentAt,
            meta_dispatch_endpoint: graph.endpoint,
            meta_dispatch_target_kind: target.kind,
            ...(target.kind === "private_comment_reply" ? { social_private_recipient_id: readString(readRecord(graph.data)?.recipient_id) ?? readString(metadata.externalUserId) } : {}),
            meta_dispatch_http_status: graph.httpStatus,
            meta_dispatch_provider_message_id: providerMessageId,
            meta_dispatch_credential_source: credentials.credentialSource,
            outbound_conversation_message_id: outboundMessage.id,
            graph_response: sanitizeGraphResponse(graph.data),
            ready_for_meta_dispatch: false,
          },
          {
            at: sentAt,
            type: "dispatch_sent",
            status: "sent",
            httpStatus: graph.httpStatus,
            providerMessageId,
            targetKind: target.kind,
          },
        ),
      })
      .eq("id", run.id);

    // Only now: the public answer says the message is already in the person's inbox.
    if (target.kind === "private_comment_reply" && automation?.publicReply)
      await import("./social-agent-queue")
        .then(({ enqueuePublicCommentReply }) => enqueuePublicCommentReply(client, { ...run, organization_id: organizationId }))
        .catch((error: unknown) => console.warn("Public answer after the private message was not queued.", error instanceof Error ? error.message : ""));

    return {
      status: "sent",
      runId: run.id,
      channel,
      targetKind: target.kind,
      providerMessageId,
      outboundMessageId: outboundMessage.id,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha ao enviar resposta Meta.";
    await markDispatchFailed(
      client,
      {
        ...run,
        metadata: { ...workingMetadata, meta_dispatch_provider_message_ids: accepted },
      },
      message,
    );

    return {
      status: "failed",
      runId: run.id,
      reason: message,
    };
  }
}

export async function processPendingApprovedMetaSocialDispatches(
  input: {
    limit?: number;
    client?: SupabaseClient;
  } = {},
) {
  const client = input.client ?? createServiceClient();
  const limit = Math.max(1, Math.min(input.limit ?? 10, 50));
  const { data, error } = await client
    .from("agent_runs")
    .select("id")
    .eq("run_status", "completed")
    .contains("metadata", {
      ready_for_meta_dispatch: true,
      meta_dispatch_status: "pending_adapter",
    })
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(
      `Nao foi possivel consultar envios sociais Meta: ${error.message}`,
    );
  }

  const results = [];

  for (const row of data ?? []) {
    results.push(
      await processApprovedMetaSocialDispatch({ client, runId: row.id }),
    );
  }

  return {
    status: "swept",
    checked: data?.length ?? 0,
    results,
  };
}

async function loadAgentRun(client: SupabaseClient, runId: string) {
  const { data, error } = await client
    .from("agent_runs")
    .select(
      "id, agent_id, organization_id, run_status, trigger_source, input_summary, output_summary, metadata, created_at",
    )
    .eq("id", runId)
    .maybeSingle<AgentRunRow>();

  if (error) {
    throw new Error(
      `Nao foi possivel carregar envio social Meta: ${error.message}`,
    );
  }

  return data ?? null;
}

async function loadMetaDispatchCredentials(
  client: SupabaseClient,
  organizationId: string,
): Promise<MetaDispatchCredentials> {
  const [config, integration, credentials] = await Promise.all([
    loadMetaGuidedOAuthConfig({ client }),
    loadMetaIntegration(client, organizationId),
    loadOrganizationMetaCredentialMap(client, organizationId),
  ]);
  const metadata = readRecord(integration?.metadata) ?? {};
  const accessToken = credentials.get("META_ACCESS_TOKEN") ?? null;
  const pageId =
    credentials.get("FACEBOOK_PAGE_ID") ??
    readString(metadata.selected_facebook_page_id) ??
    readString(metadata.facebook_page_id);
  const instagramBusinessId =
    credentials.get("INSTAGRAM_BUSINESS_ACCOUNT_ID") ??
    readString(metadata.selected_instagram_business_id) ??
    readString(metadata.instagram_business_id);
  let pageAccessToken = credentials.get("FACEBOOK_PAGE_ACCESS_TOKEN") ?? null;

  if (!pageAccessToken && accessToken && pageId) {
    pageAccessToken = await fetchMetaPageAccessToken({
      accessToken,
      config,
      pageId,
    });
  }

  return {
    accessToken,
    pageAccessToken,
    pageId,
    instagramBusinessId,
    graphVersion: config.graphVersion,
    appSecret: config.appSecret,
    integrationId: integration?.id ?? null,
    credentialSource: pageAccessToken
      ? "page_token"
      : accessToken
        ? "user_token"
        : "missing",
    grantedPermissions: readMetaSocialGrantedPermissions({
      metadata,
      scopes: integration?.scopes,
    }),
    liveActivation: normalizeMetaSocialDispatchLiveActivation(
      metadata.meta_social_dispatch_activation,
    ),
  };
}

async function loadMetaIntegration(
  client: SupabaseClient,
  organizationId: string,
) {
  const { data, error } = await client
    .from("organization_integrations")
    .select("id, scopes, metadata")
    .eq("organization_id", organizationId)
    .eq("provider_id", "meta-ads")
    .maybeSingle<OrganizationIntegrationRow>();

  if (error) {
    throw new Error(
      `Nao foi possivel carregar integracao Meta: ${error.message}`,
    );
  }

  return data ?? null;
}

async function loadOrganizationMetaCredentialMap(
  client: SupabaseClient,
  organizationId: string,
) {
  const { data, error } = await client
    .from("integration_credentials")
    .select("env_name, encrypted_value")
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .eq("integration_id", "meta")
    .in("env_name", [
      "META_ACCESS_TOKEN",
      "FACEBOOK_PAGE_ID",
      "FACEBOOK_PAGE_ACCESS_TOKEN",
      "INSTAGRAM_BUSINESS_ACCOUNT_ID",
    ]);

  if (error) {
    throw new Error(
      `Nao foi possivel carregar credenciais Meta: ${error.message}`,
    );
  }

  const credentials = new Map<string, string>();

  for (const row of (data ?? []) as CredentialRow[]) {
    if (!row.env_name || !row.encrypted_value) {
      continue;
    }

    credentials.set(row.env_name, decryptCredentialValue(row.encrypted_value));
  }

  return credentials;
}

async function sendMetaGraphRequest(input: {
  credentials: MetaDispatchCredentials;
  target: MetaSocialDispatchTarget;
  token: string;
  action?: "typing_on" | "typing_off" | "mark_seen" | "react";
  reaction?:{message_id:string;reaction:string};
}): Promise<GraphSendResult> {
  const url = new URL(
    `https://graph.facebook.com/${input.credentials.graphVersion}${input.target.endpointPath}`,
  );
  url.searchParams.set("access_token", input.token);
  url.searchParams.set(
    "appsecret_proof",
    createHmac("sha256", input.credentials.appSecret)
      .update(input.token)
      .digest("hex"),
  );

  const headers = new Headers({ Accept: "application/json" });
  let body: BodyInit;

  if (input.target.contentType === "json") {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(input.action ? { recipient: input.target.body.recipient, sender_action: input.action, payload:input.reaction } : input.target.body);
  } else {
    headers.set("Content-Type", "application/x-www-form-urlencoded");
    body = new URLSearchParams(input.target.body);
  }

  const response = await fetch(url.toString(), {
    ...(input.action ? {signal: AbortSignal.timeout(1400)} : {}),
    body,
    cache: "no-store",
    headers,
    method: "POST",
  });
  const data = (await response.json().catch(() => null)) as unknown;

  return {
    ok: response.ok,
    httpStatus: response.status,
    data,
    endpoint: sanitizeGraphUrl(url),
    targetKind: input.target.kind,
  };
}

async function insertOutboundMessage(
  client: SupabaseClient,
  input: {
    organizationId: string;
    conversationId: string | null;
    leadId: string | null;
    providerChatId: string | null;
    providerMessageId: string;
    text: string;
    runId: string;
    agentId: string;
    agentName: string | null;
    audio:Awaited<ReturnType<typeof renderSocialVoice>>|null;
    photo?:string;
    labels:string[];
    productIds?:string[];
    fallback:boolean;
    target: MetaSocialDispatchTarget;
    graph: GraphSendResult;
  },
) {
  const occurredAt = new Date().toISOString();
  const { data, error } = await client
    .from("conversation_messages")
    .insert({
      organization_id: input.organizationId,
      conversation_id: input.conversationId,
      lead_id: input.leadId,
      whatsapp_instance_id: null,
      provider: "meta",
      provider_message_id: input.providerMessageId,
      provider_chat_id: input.providerChatId,
      direction: "outbound",
      message_type: input.audio?"audio":input.photo?"image":input.target.kind,
      text_content: input.text,
      payload: {
        agent_run_id: input.runId,
        agent_id: input.agentId,
        agent_name: input.agentName,
        ...(input.photo?{mediaUrl:input.photo}:{}),
        ...(input.audio?{generated_audio_media_id:input.audio.mediaId,generated_audio_object_key:input.audio.objectKey,
          audioUrl:input.audio.url,transcription:input.text}:{}),
        ...(input.labels.length?{button_labels:input.labels}:{}),
        ...(input.productIds?.length?{product_link_ids:input.productIds}:{}),
        ...(input.fallback?{delivery_fallback:"text"}:{}),
        dispatch_target_kind: input.target.kind,
        dispatch_endpoint: input.graph.endpoint,
        graph_response: sanitizeGraphResponse(input.graph.data),
      },
      occurred_at: occurredAt,
    })
    .select("id, occurred_at")
    .single<{ id: string; occurred_at: string }>();

  if (!error && data) {
    return {
      id: data.id,
      occurredAt: data.occurred_at,
    };
  }

  if (error?.code === "23505") {
    const { data: existing } = await client
      .from("conversation_messages")
      .select("id, occurred_at")
      .eq("provider", "meta")
      .eq("organization_id", input.organizationId)
      .eq("conversation_id", input.conversationId)
      .eq("provider_message_id", input.providerMessageId)
      .maybeSingle<{ id: string; occurred_at: string }>();

    if (existing) {
      return {
        id: existing.id,
        occurredAt: existing.occurred_at,
      };
    }
  }

  throw new Error(
    error?.message ?? "Nao foi possivel registrar mensagem enviada pela Meta.",
  );
}

async function updateConversationAfterDispatch(
  client: SupabaseClient,
  input: {
    organizationId: string;
    conversationId: string | null;
    text: string;
    occurredAt: string;
  },
) {
  if (!input.conversationId) {
    return;
  }

  const { data } = await client
    .from("conversations")
    .select("metadata")
    .eq("organization_id", input.organizationId)
    .eq("id", input.conversationId)
    .maybeSingle<{ metadata: JsonRecord | null }>();
  const metadata = readRecord(data?.metadata) ?? {};

  await client
    .from("conversations")
    .update({
      status: "open",
      last_message_preview: input.text,
      last_message_at: input.occurredAt,
      metadata: {
        ...metadata,
        last_meta_outbound_at: input.occurredAt,
      },
    })
    .eq("organization_id", input.organizationId)
    .eq("id", input.conversationId);
}

async function markDispatchFailed(
  client: SupabaseClient,
  run: AgentRunRow,
  message: string,
) {
  const metadata = readRecord(run.metadata) ?? {};
  const partial = Array.isArray(metadata.meta_dispatch_provider_message_ids) && metadata.meta_dispatch_provider_message_ids.length > 0;
  const failedAt = new Date().toISOString();

  await client
    .from("agent_runs")
    .update({
      error_message: message,
      metadata: appendMetaDispatchAudit(
        {
          ...metadata,
          meta_dispatch_status: partial ? "partial" : "failed",
          meta_dispatch_error: message,
          meta_dispatch_failed_at: failedAt,
          ready_for_meta_dispatch: !partial,
        },
        {
          at: failedAt,
          type: "dispatch_failed",
          status: "failed",
          message,
        },
      ),
    })
    .eq("id", run.id);
}

async function markDispatchBlocked(
  client: SupabaseClient,
  input: {
    run: AgentRunRow;
    metadata: JsonRecord;
    readiness: ReturnType<typeof evaluateMetaSocialDispatchReadiness>;
    target: MetaSocialDispatchTarget;
  },
) {
  const blockedAt = new Date().toISOString();

  await client
    .from("agent_runs")
    .update({
      error_message: null,
      metadata: appendMetaDispatchAudit(
        {
          ...input.metadata,
          meta_dispatch_status: "blocked_pending_meta",
          meta_dispatch_blocked_at: blockedAt,
          meta_dispatch_block_reason: input.readiness.reason,
          meta_dispatch_block_detail: input.readiness.detail,
          meta_dispatch_mode: input.readiness.mode,
          meta_dispatch_required_permissions:
            input.readiness.requiredPermissions,
          meta_dispatch_missing_permissions: input.readiness.missingPermissions,
          meta_dispatch_missing_assets: input.readiness.missingAssets,
          meta_dispatch_warnings: input.readiness.warnings,
          meta_dispatch_target_kind: input.target.kind,
          meta_dispatch_endpoint: input.target.endpointPath,
          ready_for_meta_dispatch: true,
        },
        {
          at: blockedAt,
          type: "dispatch_blocked",
          status: "blocked_pending_meta",
          message: input.readiness.detail,
          targetKind: input.target.kind,
        },
      ),
    })
    .eq("id", input.run.id);
}

async function markDispatchPlanBlocked(
  client: SupabaseClient,
  run: AgentRunRow,
  message: string,
) {
  const metadata = readRecord(run.metadata) ?? {};
  const blockedAt = new Date().toISOString();

  await client
    .from("agent_runs")
    .update({
      error_message: null,
      metadata: appendMetaDispatchAudit(
        {
          ...metadata,
          meta_dispatch_status: "blocked_by_plan",
          meta_dispatch_blocked_at: blockedAt,
          meta_dispatch_block_reason: "plan_blocked",
          meta_dispatch_block_detail: message,
          ready_for_meta_dispatch: false,
        },
        {
          at: blockedAt,
          type: "dispatch_blocked",
          status: "blocked_by_plan",
          message,
        },
      ),
    })
    .eq("id", run.id);
}

async function loadMetaSocialChannelsEntitlement(
  client: SupabaseClient,
  organizationId: string,
) {
  const billing = await getOrganizationBillingAccess({
    client,
    organizationId,
  });
  return resolveMetaSocialChannelsEntitlement({
    planCode: billing.planCode,
    organizationStatus: billing.organizationStatus,
    billingState: billing.state,
    featureOverrides: billing.featureOverrides,
  });
}

function readProviderMessageId(data: unknown): string | null {
  const record = readRecord(data);
  return (
    readString(record?.message_id) ??
    readString(record?.id) ??
    readString(readRecord(record?.data)?.id)
  );
}

function readGraphError(data: unknown) {
  const error = readRecord(readRecord(data)?.error);
  return (
    readString(error?.message) ??
    readString(error?.error_user_msg) ??
    readString(error?.error_user_title)
  );
}

function sanitizeGraphResponse(data: unknown): JsonRecord {
  const record = readRecord(data);

  if (!record) {
    return {};
  }

  const error = readRecord(record.error);

  if (error) {
    return {
      error: {
        message: readString(error.message),
        type: readString(error.type),
        code: readString(error.code),
        subcode: readString(error.error_subcode),
        traceId: readString(error.fbtrace_id),
      },
    };
  }

  return {
    id: readString(record.id),
    message_id: readString(record.message_id),
    recipient_id: readString(record.recipient_id),
    success: typeof record.success === "boolean" ? record.success : undefined,
  };
}

function sanitizeGraphUrl(url: URL) {
  const safe = new URL(url.toString());
  safe.searchParams.delete("access_token");
  safe.searchParams.delete("appsecret_proof");
  return safe.toString();
}

function readMetaSocialChannel(value: unknown): MetaSocialChannel | null {
  return isMetaSocialChannel(value) ? value : null;
}

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function readString(value: unknown) {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return null;
}

function readBoolean(value: unknown) {
  return typeof value === "boolean" ? value : undefined;
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
