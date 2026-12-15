import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { requireMetaCompanyAccess } from "@/lib/meta/company-access";
import { internalSocialCompany } from "@/lib/meta/social-scope";
import { assertBillableAccess } from "@/lib/billing/trial";
import { logIntegrationAction } from "@/lib/client-os/guided-oauth";
import { loadAgentChannelAvailability } from "./channel-availability-server";
import { normalizeAgentChannelConfig, type AgentChannelConfig } from "./multichannel";
import {
  buildMetaSocialDispatchLiveActivation,
  normalizeMetaSocialDispatchLiveActivation,
  resolveMetaSocialDispatchMode,
} from "@/lib/meta/social-dispatch-policy";

const privateIds = ["instagram_direct", "facebook_messenger"] as const;

export function selectedForActivation(value: unknown, scope: string) {
  const intent = (value as AgentChannelConfig | undefined)?.authorizeOnSave;
  if (!intent) return [];
  if (intent.companyId !== scope || !Array.isArray(intent.channels))
    throw Error("A empresa mudou. Confira os canais e selecione novamente.");
  const { channels } = normalizeAgentChannelConfig(value);
  return privateIds.filter(id => intent.channels.includes(id) &&
    channels[id].privateReplyConsent && channels[id].allowPrivateReplies);
}

// The caller must first authenticate the workspace (platform admin for internal).
// Only a fresh selection can grant permission. Saved settings, clones, review
// accounts and edits to other fields never implicitly grant or revoke consent.
export async function preparePrivateSend(input: {
  userId: string;
  companyId: string | null;
  channelConfig: unknown;
}) {
  const selected = selectedForActivation(input.channelConfig, input.companyId ?? "internal");
  if (!selected.length) return;
  const client = createServiceClient();
  const companyId = input.companyId ?? await internalSocialCompany(client);
  if (!companyId) throw Error("Empresa não encontrada.");
  const company = await requireMetaCompanyAccess({client, companyId, userId:input.userId});
  if (company.status !== "active" || !["owner","admin"].includes(company.role))
    throw Error("Somente o proprietário ou administrador pode liberar o envio da empresa.");
  await assertBillableAccess({client, organizationId:companyId});
  const availability = await loadAgentChannelAvailability(client,companyId);
  for (const id of selected) {
    if (!availability[id].available) throw Error(availability[id].reason);
  }
  if (resolveMetaSocialDispatchMode(undefined,companyId) !== "live")
    throw Error("O envio pela Meta ainda não está disponível para esta empresa.");

  const {data:connection,error} = await client.from("organization_integrations")
    .select("id,updated_at,metadata,scopes").eq("organization_id",companyId)
    .eq("provider_id","meta-ads").eq("status","connected").maybeSingle();
  if (error || !connection) throw Error("Confira a conexão da Meta antes de salvar.");
  const metadata = connection.metadata ?? {};
  const existing = normalizeMetaSocialDispatchLiveActivation(metadata.meta_social_dispatch_activation);
  const changed = selected.filter(id => existing.channels[id].status !== "ready");
  if (!changed.length) return;
  const candidate = buildMetaSocialDispatchLiveActivation({
    metadata, scopes:connection.scopes, appLiveModeConfirmed:true,
    channels:Object.fromEntries(changed.map(id=>[id,true])), updatedBy:input.userId,
  });
  // Do not recompute public automation permissions or grant another inbox.
  const channels = {...existing.channels};
  for (const id of changed) {
    const channel = candidate.channels[id];
    if (channel.status !== "ready" || channel.warnings.includes("webhook_activation_not_confirmed"))
      throw Error(channel.detail && channel.status !== "ready" ? channel.detail : "Confira o recebimento de mensagens da Meta.");
    channels[id] = channel;
  }
  const activation = normalizeMetaSocialDispatchLiveActivation({...candidate, channels});

  // Commit only after the agent write succeeds. If the connection changed
  // concurrently, leave it untouched and report the partial result to the editor.
  return async (agentId?: string) => {
    try {
      if (!agentId) throw Error();
      let query = client.from("agent_registry").select("metadata").eq("id",agentId);
      query = input.companyId === null ? query.eq("scope","platform") :
        query.eq("scope","organization").eq("organization_id",companyId);
      const saved = await query.maybeSingle();
      const config = normalizeAgentChannelConfig(saved.data?.metadata?.multichannel_config);
      if (saved.error || !changed.every(id=>config.channels[id].privateReplyConsent && config.channels[id].allowPrivateReplies))
        throw Error();
      const write = await client.from("organization_integrations")
        .update({metadata:{...metadata,meta_social_dispatch_activation:activation}})
        .eq("id",connection.id).eq("organization_id",companyId).eq("status","connected")
        .eq("updated_at",connection.updated_at).select("id").maybeSingle();
      if (write.error || !write.data) throw Error();
    } catch {
      return "Agente salvo. O envio pela Meta continua pendente. Confira a conexão e selecione os canais novamente.";
    }
    await logIntegrationAction({
      client, organizationId:companyId, organizationIntegrationId:connection.id,
      providerId:"meta-ads", actorId:input.userId, action:"meta.social_dispatch.live_activation.updated",
      status:"success", metadata:{source:"agent_editor", agentId, channels:changed, activation},
    }).catch(()=>console.warn("Falha ao registrar a autorização de envio no histórico da integração."));
  };
}
