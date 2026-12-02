import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { decryptCredentialValue } from '@/lib/security/credentials-crypto';
import { loadUazapiCredentials } from '@/lib/whatsapp/uazapi-credentials';
import { fetchWhatsappOutbound } from '@/lib/whatsapp/outbound-delivery';
import type { SocialShell } from './policy';

export type WhatsappPublishingInstance = {
  id: string;
  label: string;
  phoneNumber: string | null;
  status: string;
  scope: 'organization' | 'platform';
};

export type WhatsappPublishingTarget = {
  id: string;
  instanceId: string;
  type: 'group' | 'newsletter';
  jid: string;
  name: string;
  participantCount: number | null;
};

export type WhatsappPublishingOverview = {
  instances: WhatsappPublishingInstance[];
  targets: WhatsappPublishingTarget[];
};

export type WhatsappDeliveryProgress = {
  phase?: 'ready' | 'sending' | 'published';
  sentTargetIds?: string[];
  providerIds?: string[];
};

type InstanceRow = {
  id: string;
  organization_id: string | null;
  display_name: string | null;
  phone_number: string | null;
  status: string;
  instance_token_encrypted: string | null;
  metadata: Record<string, unknown> | null;
};

type TargetRow = {
  id: string;
  whatsapp_instance_id: string;
  target_type: string;
  provider_jid: string;
  display_name: string | null;
  participant_count: number | null;
  enabled: boolean | null;
};

function instanceLabel(row: InstanceRow): string {
  const agentName = typeof row.metadata?.agent_name === 'string' ? row.metadata.agent_name.trim() : '';
  const display = (row.display_name ?? '').trim();
  const phone = (row.phone_number ?? '').trim();
  if (display && phone && !display.includes(phone)) return `${display} (${phone})`;
  if (display) return display;
  if (agentName && phone) return `${agentName} (${phone})`;
  if (agentName) return agentName;
  if (phone) return phone;
  return 'WhatsApp conectado';
}

export async function listWhatsappPublishingOverview(
  client: SupabaseClient,
  organizationId: string,
  shell: SocialShell = 'client',
): Promise<WhatsappPublishingOverview> {
  const queries = [
    client
      .from('whatsapp_instances')
      .select('id, organization_id, display_name, phone_number, status, instance_token_encrypted, metadata')
      .eq('provider', 'uazapi')
      .eq('organization_id', organizationId)
      .eq('status', 'connected')
      .order('updated_at', { ascending: false })
      .limit(10),
  ];

  if (shell === 'admin') {
    queries.push(
      client
        .from('whatsapp_instances')
        .select('id, organization_id, display_name, phone_number, status, instance_token_encrypted, metadata')
        .eq('provider', 'uazapi')
        .contains('metadata', { admin_whatsapp: true })
        .eq('status', 'connected')
        .order('updated_at', { ascending: false })
        .limit(10),
    );
  }

  const results = await Promise.all(queries);
  const byId = new Map<string, WhatsappPublishingInstance>();
  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    if (res.error || !Array.isArray(res.data)) continue;
    for (const row of res.data as InstanceRow[]) {
      if (!row.instance_token_encrypted || byId.has(row.id)) continue;
      const isPlatform = Boolean(row.metadata?.admin_whatsapp);
      byId.set(row.id, {
        id: row.id,
        label: instanceLabel(row),
        phoneNumber: row.phone_number ?? null,
        status: row.status,
        scope: isPlatform ? 'platform' : 'organization',
      });
    }
  }

  const instances = Array.from(byId.values());
  if (!instances.length) return { instances: [], targets: [] };

  const targetRes = await client
    .from('whatsapp_channel_targets')
    .select('id, whatsapp_instance_id, target_type, provider_jid, display_name, participant_count, enabled')
    .in('whatsapp_instance_id', instances.map(i => i.id))
    .in('target_type', ['group', 'newsletter'])
    .eq('enabled', true)
    .order('display_name', { ascending: true })
    .limit(120);

  const targets: WhatsappPublishingTarget[] = (targetRes.error ? [] : (targetRes.data ?? []) as TargetRow[]).map(t => ({
    id: t.id,
    instanceId: t.whatsapp_instance_id,
    type: t.target_type === 'newsletter' ? 'newsletter' : 'group',
    jid: t.provider_jid,
    name: (t.display_name ?? '').trim() || t.provider_jid,
    participantCount: t.participant_count ?? null,
  }));

  return { instances, targets };
}

export async function loadAuthorizedWhatsappInstance(
  client: SupabaseClient,
  organizationId: string,
  instanceId: string,
  allowPlatformAdminInstance = false,
): Promise<{ instance: InstanceRow; token: string; baseUrl: string; label: string }> {
  const res = await client
    .from('whatsapp_instances')
    .select('id, organization_id, display_name, phone_number, status, instance_token_encrypted, metadata')
    .eq('id', instanceId)
    .eq('provider', 'uazapi')
    .maybeSingle<InstanceRow>();

  const row = res.data;
  const ownedByOrg = row?.organization_id === organizationId;
  const isInternal = Boolean(allowPlatformAdminInstance && row?.metadata?.admin_whatsapp);
  if (res.error || !row || (!ownedByOrg && !isInternal) || row.status !== 'connected' || !row.instance_token_encrypted) {
    throw new Error('Conecte novamente a instância WhatsApp selecionada antes de publicar.');
  }

  const creds = await loadUazapiCredentials(client);
  if (!creds?.baseUrl) {
    throw new Error('Integração WhatsApp (UAZAPI) não configurada neste ambiente.');
  }

  return {
    instance: row,
    token: decryptCredentialValue(row.instance_token_encrypted),
    baseUrl: creds.baseUrl.replace(/\/$/, ''),
    label: instanceLabel(row),
  };
}

async function callUazapiPost(
  baseUrl: string,
  token: string,
  path: string,
  body: Record<string, unknown>,
  scope: { instanceId: string; client: SupabaseClient },
) {
  const response = await fetchWhatsappOutbound(
    `${baseUrl}${path}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        token,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
      cache: 'no-store',
    },
    { instanceId: scope.instanceId, client: scope.client, source: 'social_publishing' },
  );
  const data = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (!response.ok) {
    const detail = typeof data?.error === 'string' ? data.error : typeof data?.message === 'string' ? data.message : `HTTP ${response.status}`;
    throw new Error(`WhatsApp não confirmou o envio (${detail.slice(0, 120)}).`);
  }
  const providerId = String(data?.id ?? data?.messageid ?? data?.messageId ?? (data?.data as Record<string, unknown> | undefined)?.id ?? '').trim() || null;
  return { providerId, data };
}

export async function advanceWhatsappSocialDelivery(input: {
  client: SupabaseClient;
  organizationId: string;
  target: 'whatsapp_status' | 'whatsapp_groups';
  instanceId: string;
  targetIds?: string[];
  mediaUrl: string;
  mediaType?: 'video' | 'image';
  caption: string;
  postId: string;
  progress: WhatsappDeliveryProgress;
  save: (progress: WhatsappDeliveryProgress) => Promise<void>;
  allowPlatformAdminInstance?: boolean;
}): Promise<{ done: boolean; id: string | null; url: string | null }> {
  const { client, organizationId, target, instanceId, mediaUrl, caption, postId, progress, save } = input;
  const mediaKind = input.mediaType ?? 'video';

  if (progress.phase === 'sending') {
    throw new Error('Resultado do envio no WhatsApp incerto. Confira o aparelho antes de reenviar; o sistema bloqueou repetição automática.');
  }

  const { instance, token, baseUrl } = await loadAuthorizedWhatsappInstance(
    client,
    organizationId,
    instanceId,
    input.allowPlatformAdminInstance ?? true,
  );
  const outboundScope = { instanceId: instance.id, client };

  if (target === 'whatsapp_status') {
    progress.phase = 'sending';
    await save(progress);
    const res = await callUazapiPost(
      baseUrl,
      token,
      '/send/status',
      {
        type: mediaKind,
        file: mediaUrl,
        ...(caption.trim() ? { text: caption.trim() } : {}),
        track_source: 'social_publishing_human',
      },
      outboundScope,
    );
    progress.phase = 'published';
    progress.providerIds = [...(progress.providerIds ?? []), ...(res.providerId ? [res.providerId] : [])];
    await save(progress);
    return { done: true, id: res.providerId ?? `status:${postId}`, url: null };
  }

  const requestedIds = [...new Set((input.targetIds ?? []).filter(Boolean))];
  if (!requestedIds.length) {
    throw new Error('Selecione ao menos um grupo ou canal do WhatsApp.');
  }

  const targetsRes = await client
    .from('whatsapp_channel_targets')
    .select('id, whatsapp_instance_id, target_type, provider_jid, display_name, enabled')
    .eq('whatsapp_instance_id', instance.id)
    .in('id', requestedIds)
    .eq('enabled', true);

  if (targetsRes.error) {
    throw new Error('Não foi possível consultar os grupos e canais selecionados.');
  }
  const rows = (targetsRes.data ?? []) as TargetRow[];
  if (!rows.length) {
    throw new Error('Os grupos ou canais selecionados não estão mais habilitados nesta instância WhatsApp.');
  }

  const sent = new Set(progress.sentTargetIds ?? []);
  const providerIds = [...(progress.providerIds ?? [])];

  for (const row of rows) {
    if (sent.has(row.id)) continue;
    progress.phase = 'sending';
    await save(progress);
    const res = await callUazapiPost(
      baseUrl,
      token,
      '/send/media',
      {
        number: row.provider_jid,
        type: mediaKind,
        file: mediaUrl,
        ...(caption.trim() ? { text: caption.trim() } : {}),
        track_source: 'social_publishing_human',
        track_id: `social_${postId}_${row.id}`,
      },
      outboundScope,
    );
    sent.add(row.id);
    if (res.providerId) providerIds.push(res.providerId);
    progress.phase = 'ready';
    progress.sentTargetIds = Array.from(sent);
    progress.providerIds = providerIds;
    await save(progress);
  }

  progress.phase = 'published';
  await save(progress);
  return { done: true, id: providerIds[0] ?? `groups:${postId}`, url: null };
}
