import 'server-only';
import { createHash } from 'node:crypto';
import { mkdtemp, open, rm, statfs } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadR2Config, buildPublicObjectUrl } from '@/lib/storage/r2';
import { beginR2Multipart, putR2Part, completeR2Multipart, removeR2Multipart, r2Request, multipartEtag } from '@/lib/storage/r2-multipart';
import { getOrganizationStorageState } from '@/lib/storage/quotas';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { assertPublishingContract } from '@/lib/billing/publishing-service-access';
import { inspectVideoFile } from './media';
import { uploadManifest, uploadPartLength, socialUploadPartBytes, socialUploadMaxBytes, type SocialUploadView } from './upload-policy';

type Upload = { id: string; organization_id: string; created_by: string; file_name: string; size_bytes: number; hashes: string[]; parts: string[]; object_key: string; upload_id: string | null; status: string; retention_choice?: string; lease_id: string; lease_until: string | null; expires_at: string; error_message: string | null };
export const largeUploadsEnabled = (organizationId?: string) => {
  if (process.env.SOCIAL_LARGE_UPLOADS_ENABLED !== 'true') return false;
  const configured = process.env.SOCIAL_LARGE_UPLOAD_ORGANIZATIONS?.trim();
  // The worker/global readiness check has no tenant. Every browser write is
  // checked again with the authorized organization before consuming the body.
  if (!organizationId || !configured) return true;
  return configured.split(',').map(id => id.trim()).includes(organizationId);
};
const view = (u: Upload): SocialUploadView => ({ id: u.id, name: u.file_name, size: Number(u.size_bytes), received: Math.min(u.parts.length * socialUploadPartBytes, Number(u.size_bytes)), status: u.status, error: u.error_message, expiresAt: u.expires_at, mediaId: u.status === 'ready' ? u.id : null });
async function config(client: SupabaseClient) { const r = await loadR2Config(client); if (!r.ok) throw Error('Armazenamento indisponível.'); return r.config; }
async function load(client: SupabaseClient, org: string, id: string) {
  const r = await client.from('social_uploads').select('*').eq('organization_id', org).eq('id', id).single();
  if (r.error || !r.data) throw Error('Envio não encontrado nesta empresa.'); return r.data as Upload;
}
async function claim(client: SupabaseClient, org: string, id: string, action: string, part?: number) {
  const r = await client.rpc('claim_social_upload', { p_org: org, p_id: id, p_action: action, p_part: part ?? null });
  if (r.error) throw Error('Não foi possível reservar o processamento do envio.'); return r.data as Upload | null;
}
async function finish(client: SupabaseClient, u: Upload, action: string, payload: Record<string, unknown> = {}) {
  const r = await client.rpc('finish_social_upload', { p_org: u.organization_id, p_id: u.id, p_lease: u.lease_id, p_action: action, p_payload: payload });
  if (r.error) throw Error('A confirmação do envio está pendente. Atualize e retome.'); return r.data as Upload;
}
export async function socialUploadOverview(client: SupabaseClient, org: string) {
  if (!largeUploadsEnabled(org)) return { enabled: false, maxBytes: 0, temporaryMaxBytes: 0, availableBytes: 0, uploads: [] };
  const [state, r] = await Promise.all([getOrganizationStorageState({ client, organizationId: org, publishing:true }), client.from('social_uploads').select('*').eq('organization_id', org).eq('capacity_released', false).order('created_at', { ascending: false }).limit(20)]);
  if (r.error) throw Error('O upload retomável ainda precisa da preparação do banco.');
  return {
    enabled: true,
    maxBytes: Math.min(socialUploadMaxBytes, state.entitlement.storageVideoMaxBytes),
    temporaryMaxBytes: state.entitlement.totalStorageLimitBytes > 0 ? socialUploadMaxBytes : 0,
    availableBytes: state.availableBytes,
    uploads: (r.data as Upload[]).map(view),
  };
}
export async function startSocialUpload(client: SupabaseClient, org: string, user: string, body: Record<string, unknown>) {
  const { size, hashes } = uploadManifest(body.size, body.hashes);
  const name = typeof body.name === 'string' ? body.name.replace(/[\x00-\x1f]/g, '').slice(0, 200).trim() : '';
  if (!name || !/\.mp4$/i.test(name)) throw Error('Selecione um arquivo MP4.');
  const fingerprint = createHash('sha256').update(`${size}:${hashes.join(':')}`).digest('hex');
  const retentionChoice = body.keepFile === false ? 'delete_after_publish' : 'keep';
  const r = await client.rpc('start_social_upload', { p_org: org, p_user: user, p_name: name, p_size: size, p_hashes: hashes, p_fingerprint: fingerprint, p_retention_choice: retentionChoice });
  if (r.error) throw Error(r.error.message.includes('social_storage_limit') ? 'O vídeo ultrapassa o limite por arquivo ou o espaço disponível no seu plano.' : r.error.message.includes('social_upload_limit') ? 'Conclua ou remova um dos três envios em andamento.' : 'Não foi possível reservar espaço para o vídeo.');
  let u = r.data as Upload;
  if (u.status === 'initializing' && !u.retention_choice) {
    const choice = await client.from('social_uploads').update({retention_choice: retentionChoice}).eq('id',u.id).eq('organization_id',org).is('retention_choice',null).select('*').maybeSingle();
    if (choice.error) throw Error('Não foi possível registrar a escolha de armazenamento.');
    u = choice.data ?? await load(client,org,u.id);
  }
  if (u.status === 'initializing') {
    const locked = await claim(client, org, u.id, 'initialize');
    if (!locked) throw Error('O envio está sendo preparado. Aguarde alguns instantes e retome.');
    try {
      const uploadId = await beginR2Multipart(await config(client), u.object_key);
      u = await finish(client, locked, 'initialized', { uploadId });
    } catch (e) { await finish(client, locked, 'release').catch(() => {}); throw e; }
  }
  return view(u);
}
export async function writeSocialUploadPart(client: SupabaseClient, org: string, id: string, part: number, bytes: Buffer) {
  const current = await load(client, org, id);
  if (bytes.length !== uploadPartLength(Number(current.size_bytes), part) || createHash('sha256').update(bytes).digest('hex') !== current.hashes[part - 1]) throw Error('O bloco não corresponde ao vídeo selecionado. Escolha o mesmo arquivo para retomar.');
  if (current.status !== 'uploading' || Date.parse(current.expires_at) <= Date.now()) throw Error('Este envio não aceita novos blocos.');
  // A lost HTTP response after recording a part is safe to retry without another R2 write.
  if (part <= current.parts.length) return view(current);
  const u = await claim(client, org, id, 'part', part);
  if (!u?.upload_id) throw Error('Outro bloco está sendo processado. Aguarde e retome.');
  try {
    const etag = await putR2Part(await config(client), u.object_key, u.upload_id, part, bytes);
    return view(await finish(client, u, 'part', { part, etag }));
  } catch (e) { await finish(client, u, 'release').catch(() => {}); throw e; }
}
export async function completeSocialUpload(client: SupabaseClient, org: string, id: string) {
  const current = await load(client, org, id);
  if (['processing', 'ready'].includes(current.status)) return view(current);
  const u = await claim(client, org, id, 'complete');
  if (!u?.upload_id) throw Error('Ainda faltam blocos ou há uma operação em andamento. Retome o envio.');
  try {
    await completeR2Multipart(await config(client), u.object_key, u.upload_id, u.parts, Number(u.size_bytes));
    return view(await finish(client, u, 'completed'));
  } catch (e) { await finish(client, u, 'release').catch(() => {}); throw e; }
}
export async function cancelSocialUpload(client: SupabaseClient, org: string, id: string) {
  const now = new Date().toISOString();
  const r = await client.from('social_uploads').update({ status: 'cancelled', updated_at: now }).eq('id', id).eq('organization_id', org).in('status', ['initializing', 'uploading', 'processing', 'failed', 'cancelled']).or(`lease_until.is.null,lease_until.lt.${now}`).select('*').maybeSingle();
  if (r.error || !r.data) throw Error('O arquivo está em processamento ou já foi concluído. Atualize antes de remover.');
  await cleanupSocialUpload(client, org, id);
  return view(await load(client, org, id));
}
async function cleanupSocialUpload(client: SupabaseClient, org: string, id: string) {
  const u = await claim(client, org, id, 'cleanup'); if (!u) return;
  try { await removeR2Multipart(await config(client), u.object_key, u.upload_id); await finish(client, u, 'cleaned'); }
  catch (e) { await finish(client, u, 'release').catch(() => {}); throw e; }
}
export async function inspectSocialUpload(client: SupabaseClient, org: string, id: string) {
  const u = await claim(client, org, id, 'inspect'); if (!u) return { skipped: true };
  let directory: string | undefined;
  try {
    await assertOrganicPublishingAccess(client, org); await assertPublishingContract(org, client);
    const disk = await statfs(tmpdir());
    if (disk.bavail * disk.bsize < Number(u.size_bytes) + 1024 * 1024 * 1024) throw Error('Validação aguardando espaço no servidor.');
    directory = await mkdtemp(join(tmpdir(), 'connecty-social-upload-'));
    const path = join(directory, 'video.mp4'), c = await config(client), etag = multipartEtag(u.parts);
    const response = await r2Request(c, u.object_key, 'GET', {}, undefined, { 'if-match': `"${etag}"` }, 180000);
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) !== Number(u.size_bytes)) { await response.body?.cancel(); throw Error('O arquivo armazenado não corresponde ao envio.'); }
    const reader = response.body.getReader(), file = await open(path, 'wx'), full = createHash('sha256');
    let length = 0, index = 0, inPart = 0, partHash = createHash('sha256'), header = Buffer.alloc(0);
    try {
      while (true) {
        const block = await reader.read(); if (block.done) break;
        const bytes = Buffer.from(block.value); length += bytes.length;
        if (length > Number(u.size_bytes)) throw Error('O arquivo excedeu o tamanho reservado.');
        if (header.length < 12) header = Buffer.concat([header, bytes.subarray(0, 12 - header.length)]);
        full.update(bytes);
        for (let pos = 0; pos < bytes.length;) {
          const count = Math.min(bytes.length - pos, uploadPartLength(Number(u.size_bytes), index + 1) - inPart);
          partHash.update(bytes.subarray(pos, pos + count)); inPart += count; pos += count;
          if (inPart === uploadPartLength(Number(u.size_bytes), index + 1)) {
            if (partHash.digest('hex') !== u.hashes[index]) throw Error('A integridade de um bloco não foi confirmada.');
            index++; inPart = 0; partHash = createHash('sha256');
          }
        }
        // FileHandle.write can perform a short write; persist every byte before continuing.
        for (let offset = 0; offset < bytes.length;) { const w = await file.write(bytes, offset, bytes.length - offset); if (!w.bytesWritten) throw Error('Falha ao gravar o vídeo temporário.'); offset += w.bytesWritten; }
      }
    } finally { await reader.cancel().catch(() => {}); await file.close(); }
    if (length !== Number(u.size_bytes) || index !== u.hashes.length || header.subarray(4, 8).toString('ascii') !== 'ftyp') throw Error('Arquivo incompleto ou não reconhecido como MP4.');
    const check = await inspectVideoFile(path, length, full.digest('hex'), undefined, true);
    const metadata = { social_retention_choice: u.retention_choice ?? 'keep', meta_organic_media: true, storage_provider: 'cloudflare-r2', storage_key: u.object_key, storage_url: buildPublicObjectUrl(c.publicUrl, u.object_key), file_name: u.file_name, content_type: 'video/mp4', size: length, uploaded_at: new Date().toISOString(), uploaded_by: u.created_by, social_video_check: check, social_upload_hashes: u.hashes, storage_etag: etag };
    await finish(client, u, 'ready', { metadata }); return { ready: true };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Não foi possível validar o vídeo.';
    await finish(client, u, 'failed', { error: message }).catch(() => {});
    return { failed: true, error: message };
  } finally { if (directory) await rm(directory, { recursive: true, force: true }); }
}
export async function cleanupSocialUploads(client: SupabaseClient) {
  // A rollout rollback stops new uploads, but must not strand existing quota reservations.
  const now = new Date().toISOString();
  const cleanup = await client.from('social_uploads').select('id,organization_id').eq('capacity_released', false).neq('status', 'ready').or(`status.in.(failed,cancelled),expires_at.lt.${now}`).order('updated_at').limit(2);
  if (cleanup.error) {
    if (['42P01', 'PGRST205'].includes(cleanup.error.code)) return { skipped: 'migration-pending' };
    throw Error('Não foi possível consultar a limpeza dos uploads.');
  }
  for (const row of cleanup.data ?? []) await cleanupSocialUpload(client, row.organization_id, row.id);
  return { checked: cleanup.data?.length ?? 0 };
}
export async function processSocialUploads(client: SupabaseClient) {
  if (!largeUploadsEnabled()) return { skipped: 'disabled' };
  const now = new Date().toISOString();
  const pending = await client.from('social_uploads').select('id,organization_id').eq('status', 'processing').gt('expires_at', now).or(`lease_until.is.null,lease_until.lt.${now}`).order('updated_at').limit(1);
  if (pending.error) throw Error('Não foi possível consultar os vídeos aguardando validação.');
  const row = pending.data?.[0]; return row ? inspectSocialUpload(client, row.organization_id, row.id) : { pending: 0 };
}
