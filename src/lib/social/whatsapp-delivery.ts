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
  is_admin?: boolean | null;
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

/** A channel the number only follows cannot receive a post from it. */
const canPost = (t: TargetRow) => t.target_type !== 'newsletter' || t.is_admin !== false;

function mapTargetRow(t: TargetRow): WhatsappPublishingTarget {
  return {
    id: t.id,
    instanceId: t.whatsapp_instance_id,
    type: t.target_type === 'newsletter' ? 'newsletter' : 'group',
    jid: t.provider_jid,
    name: (t.display_name ?? '').trim() || t.provider_jid,
    participantCount: t.participant_count ?? null,
  };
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
    .select('id, whatsapp_instance_id, target_type, provider_jid, display_name, participant_count, is_admin, enabled')
    .in('whatsapp_instance_id', instances.map(i => i.id))
    .in('target_type', ['group', 'newsletter'])
    .order('display_name', { ascending: true })
    .limit(250);

  const targets: WhatsappPublishingTarget[] = (targetRes.error ? [] : (targetRes.data ?? []) as TargetRow[]).filter(canPost).map(mapTargetRow);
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

type ExtractedTarget = {
  jid: string;
  name: string;
  description: string | null;
  participantCount: number | null;
  isAdmin: boolean | null;
  isAnnouncement: boolean | null;
};

function readStringField(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return null;
}

function readNumberField(record: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val);
    if (Array.isArray(val)) return val.length;
  }
  return null;
}

function extractTargetsFromProvider(payload: unknown, type: 'group' | 'newsletter'): ExtractedTarget[] {
  const candidates: unknown[] = [];
  if (Array.isArray(payload)) {
    candidates.push(...payload);
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const key of ['groups', 'newsletters', 'channels', 'data', 'items', 'list', 'results']) {
      if (Array.isArray(obj[key])) candidates.push(...(obj[key] as unknown[]));
    }
  }

  const byJid = new Map<string, ExtractedTarget>();
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    const nestedMeta = rec.thread_metadata && typeof rec.thread_metadata === 'object' ? (rec.thread_metadata as Record<string, unknown>) : null;
    const nestedNameObj = nestedMeta?.name && typeof nestedMeta.name === 'object' ? (nestedMeta.name as Record<string, unknown>) : null;
    const nestedDescObj = nestedMeta?.description && typeof nestedMeta.description === 'object' ? (nestedMeta.description as Record<string, unknown>) : null;

    const rawJid = readStringField(rec, ['JID', 'jid', 'id', 'chatid', 'chatId', 'groupJid', 'newsletterJid']);
    if (!rawJid) continue;
    const jid = rawJid.includes('@')
      ? rawJid
      : type === 'newsletter'
        ? `${rawJid}@newsletter`
        : `${rawJid}@g.us`;
    if (type === 'group' && !jid.endsWith('@g.us')) continue;
    if (type === 'newsletter' && !jid.endsWith('@newsletter')) continue;

    const name =
      readStringField(rec, ['Name', 'name', 'Subject', 'subject', 'title', 'displayName']) ??
      (nestedNameObj ? readStringField(nestedNameObj, ['text', 'name']) : null) ??
      (nestedMeta ? readStringField(nestedMeta, ['name', 'subject', 'title']) : null) ??
      jid;

    const description =
      readStringField(rec, ['Topic', 'topic', 'Description', 'description']) ??
      (nestedDescObj ? readStringField(nestedDescObj, ['text', 'description']) : null) ??
      null;

    const participantCount =
      readNumberField(rec, ['ParticipantCount', 'participantCount', 'size', 'Size', 'SubscribersCount', 'subscribers_count', 'Participants', 'participants']) ??
      (nestedMeta ? readNumberField(nestedMeta, ['subscribers_count', 'subscribersCount']) : null);

    const viewer = rec.viewer_metadata && typeof rec.viewer_metadata === 'object' ? readStringField(rec.viewer_metadata as Record<string, unknown>, ['role']) : null;
    const isAdmin = type === 'newsletter' && viewer ? ['owner', 'admin'].includes(viewer.toLowerCase()) : typeof rec.IsAdmin === 'boolean' ? rec.IsAdmin : typeof rec.isAdmin === 'boolean' ? rec.isAdmin : null;
    const isAnnouncement = typeof rec.IsAnnounce === 'boolean' ? rec.IsAnnounce : typeof rec.announce === 'boolean' ? rec.announce : null;

    byJid.set(jid, { jid, name: name.slice(0, 180), description: description?.slice(0, 500) ?? null, participantCount, isAdmin, isAnnouncement });
  }
  return Array.from(byJid.values());
}

async function callUazapiGet(baseUrl: string, token: string, path: string): Promise<unknown> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'GET',
    headers: { token, Accept: 'application/json' },
    signal: AbortSignal.timeout(25000),
    cache: 'no-store',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return data;
}

export async function syncWhatsappPublishingTargets(
  client: SupabaseClient,
  organizationId: string,
  instanceId: string,
  allowPlatformAdminInstance = false,
): Promise<{ instanceId: string; targets: WhatsappPublishingTarget[]; warnings: string[] }> {
  const { instance, token, baseUrl } = await loadAuthorizedWhatsappInstance(
    client,
    organizationId,
    instanceId,
    allowPlatformAdminInstance,
  );

  const [groupsRes, newslettersRes] = await Promise.allSettled([
    callUazapiGet(baseUrl, token, '/group/list?noparticipants=true'),
    callUazapiGet(baseUrl, token, '/newsletter/list'),
  ]);

  const warnings: string[] = [];
  const isPlatform = Boolean(instance.metadata?.admin_whatsapp);
  const scope = isPlatform ? 'platform' : 'organization';
  const agentId = typeof instance.metadata?.agent_id === 'string' ? instance.metadata.agent_id : null;
  const now = new Date().toISOString();

  const upsertItems = async (type: 'group' | 'newsletter', items: ExtractedTarget[]) => {
    if (!items.length) return;
    const rows = items.map(item => ({
      scope,
      organization_id: scope === 'organization' ? instance.organization_id : null,
      whatsapp_instance_id: instance.id,
      agent_id: agentId,
      provider: 'uazapi',
      target_type: type,
      provider_jid: item.jid,
      display_name: item.name,
      description: item.description,
      participant_count: item.participantCount,
      is_admin: item.isAdmin,
      is_announcement: item.isAnnouncement,
      last_synced_at: now,
    }));
    const res = await client
      .from('whatsapp_channel_targets')
      .upsert(rows, {
        onConflict: 'whatsapp_instance_id,target_type,provider_jid',
        ignoreDuplicates: false,
      });
    if (res.error) {
      warnings.push(`Não foi possível atualizar a lista local de ${type === 'group' ? 'grupos' : 'canais'}.`);
    }
  };

  if (groupsRes.status === 'fulfilled') {
    await upsertItems('group', extractTargetsFromProvider(groupsRes.value, 'group'));
  } else {
    warnings.push('Não foi possível consultar grupos novos neste instante; exibindo os já sincronizados.');
  }

  if (newslettersRes.status === 'fulfilled') {
    await upsertItems('newsletter', extractTargetsFromProvider(newslettersRes.value, 'newsletter'));
  } else {
    warnings.push('Não foi possível consultar canais novos neste instante; exibindo os já sincronizados.');
  }

  const listRes = await client
    .from('whatsapp_channel_targets')
    .select('id, whatsapp_instance_id, target_type, provider_jid, display_name, participant_count, is_admin, enabled')
    .eq('whatsapp_instance_id', instance.id)
    .in('target_type', ['group', 'newsletter'])
    .order('display_name', { ascending: true })
    .limit(250);

  const targets = (listRes.error ? [] : (listRes.data ?? []) as TargetRow[]).filter(canPost).map(mapTargetRow);
  return { instanceId: instance.id, targets, warnings };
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
  // A Status answers with "Id", unlike every other message.
  const providerId = String(data?.id ?? data?.Id ?? data?.messageid ?? data?.messageId ?? (data?.data as Record<string, unknown> | undefined)?.id ?? '').trim() || null;
  return { providerId, data };
}

export async function advanceWhatsappSocialDelivery(input: {
  client: SupabaseClient;
  organizationId: string;
  target: 'whatsapp_status' | 'whatsapp_groups' | 'whatsapp_channel';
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

  // Already received: an interrupted round never posts it twice.
  if (target === 'whatsapp_status' && progress.phase === 'published') return { done: true, id: progress.providerIds?.at(-1) ?? `status:${postId}`, url: null };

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
    throw new Error(target === 'whatsapp_channel' ? 'Selecione o canal do WhatsApp.' : 'Selecione ao menos um grupo ou canal do WhatsApp.');
  }

  const targetsRes = await client
    .from('whatsapp_channel_targets')
    .select('id, whatsapp_instance_id, target_type, provider_jid, display_name, is_admin, enabled')
    .eq('whatsapp_instance_id', instance.id)
    .in('id', requestedIds);

  if (targetsRes.error) {
    throw new Error('Não foi possível consultar os grupos e canais selecionados.');
  }
  const rows = ((targetsRes.data ?? []) as TargetRow[]).filter(r => canPost(r) && (target !== 'whatsapp_channel' || r.target_type === 'newsletter'));
  if (!rows.length) {
    if (target === 'whatsapp_channel') throw new Error('Este número não administra mais o canal escolhido. Atualize os canais e escolha de novo.');
    throw new Error('Os grupos ou canais selecionados não pertencem à instância WhatsApp conectada.');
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
  return { done: true, id: providerIds[0] ?? `${target === 'whatsapp_channel' ? 'channel' : 'groups'}:${postId}`, url: null };
}
