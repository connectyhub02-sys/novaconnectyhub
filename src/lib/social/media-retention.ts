import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadR2Config } from '@/lib/storage/r2';
import { r2Request } from '@/lib/storage/r2-multipart';

export async function setMediaRetention(client: SupabaseClient, org: string, id: string, keep: unknown) {
  if (typeof keep !== 'boolean') throw Error('Escolha se deseja manter o arquivo.');
  const result = await client.rpc('set_social_media_retention', { p_org: org, p_id: id, p_keep: keep });
  if (result.error) throw Error('Este arquivo não aceita alteração de retenção. Atualize a biblioteca.');
  return { message: keep ? 'Arquivo mantido na biblioteca e contabilizado no seu armazenamento.' : 'Exclusão automática após 24 horas da publicação confirmada em todos os destinos. Agendamentos e pendências preservam o arquivo.' };
}

export async function cleanupPublishedMedia(client: SupabaseClient) {
  const candidates = await client.from('social_media_retention').select('media_id').eq('mode', 'delete_after_publish').neq('state', 'deleted').order('checked_at').limit(100);
  if (candidates.error) throw Error('Não foi possível consultar a retenção de mídia.');
  let deleted = 0;
  for (const row of candidates.data ?? []) {
    const claim = await client.rpc('claim_social_media_removal', { p_id: row.media_id });
    if (claim.error) throw Error('Não foi possível reservar a exclusão da mídia.');
    const receipt = claim.data;
    if (!receipt) continue;
    try {
      if (!receipt.object_key.startsWith(`meta/organic/${receipt.organization_id}/`) || receipt.object_key.includes('..')) throw Error('Chave fora da empresa.');
      const config = await loadR2Config(client); if (!config.ok) throw Error('Armazenamento indisponível.');
      const before = await r2Request(config.config, receipt.object_key, 'HEAD');
      if (before.status !== 404) {
        if (!before.ok || Number(before.headers.get('content-length')) !== Number(receipt.bytes)) throw Error('Objeto não corresponde ao registro de armazenamento.');
        const removed = await r2Request(config.config, receipt.object_key, 'DELETE');
        await removed.body?.cancel();
        if (!removed.ok && removed.status !== 404) throw Error('Cloudflare ainda não confirmou a exclusão.');
      }
      const after = await r2Request(config.config, receipt.object_key, 'HEAD');
      if (after.status !== 404) throw Error('Exclusão ainda não confirmada no armazenamento.');
      const finish = await client.rpc('finish_social_media_removal', { p_id: row.media_id, p_lease: receipt.lease_id });
      if (finish.error) throw Error('Liberação de espaço pendente de conciliação.');
      deleted++;
    } catch {
      // Keep quota until physical absence is confirmed. Retrying is idempotent.
      await client.rpc('finish_social_media_removal', { p_id: row.media_id, p_lease: receipt.lease_id, p_error: 'Exclusão ou conciliação pendente; nova tentativa automática.' });
    }
    if (deleted >= 10) break;
  }
  return { checked: candidates.data?.length ?? 0, deleted };
}
