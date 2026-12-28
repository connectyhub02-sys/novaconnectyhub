import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireMetaCompanyAccess } from '@/lib/meta/company-access';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { assertPublishingContract, assertPublishingWrite } from '@/lib/billing/publishing-service-access';
import { parseContentOrigin } from './content-groups-model';
import { completeSocialUpload, startSocialUpload, writeSocialUploadPart } from './uploads';
import { uploadManifest, type SocialUploadView } from './upload-policy';
import type { PhoneUploadState } from './phone-upload-model';

type Row = { id: string; organization_id: string; created_by: string; title: string; fingerprint: string | null; upload_id: string | null; opened_at: string | null; expires_at: string };
const columns = 'id,organization_id,created_by,title,fingerprint,upload_id,opened_at,expires_at';
const late = 'Este código venceu ou já foi usado. Gere outro no painel.';
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
/** Once a file was chosen the code no longer runs against the clock of the QR, only against a slow connection. */
const sendingMs = 2 * 3600000;

export async function createPhoneUpload(client: SupabaseClient, org: string, user: string, raw: { origin?: unknown; title?: unknown }) {
  // A video that is not on any network yet has no origin.
  const origin = raw.origin === undefined ? [] : parseContentOrigin(raw.origin), token = randomBytes(24).toString('base64url'), now = new Date().toISOString();
  // One open code per person: making another one closes the code nobody used.
  const old = await client.from('social_phone_uploads').update({ expires_at: now }).eq('organization_id', org).eq('created_by', user).is('fingerprint', null).gt('expires_at', now);
  if (old.error) throw Error('O envio pelo celular está indisponível agora. Tente de novo em instantes.');
  const r = await client.from('social_phone_uploads').insert({ organization_id: org, created_by: user, token_hash: hash(token), origin, title: typeof raw.title === 'string' ? raw.title.replace(/\s+/g, ' ').trim().slice(0, 200) : '' }).select('id,expires_at').single();
  if (r.error) throw Error('Não foi possível criar o código. Tente de novo.');
  return { id: r.data.id as string, token, expiresAt: r.data.expires_at as string };
}

/** What the computer shows while the phone works. */
export async function phoneUploadState(client: SupabaseClient, org: string, user: string, id: string): Promise<PhoneUploadState> {
  const r = await client.from('social_phone_uploads').select(columns).eq('organization_id', org).eq('created_by', user).eq('id', id).maybeSingle();
  if (r.error || !r.data) throw Error('Código não encontrado.');
  const row = r.data as Row;
  if (!row.upload_id) return { state: Date.parse(row.expires_at) <= Date.now() ? 'expired' : row.opened_at ? 'opened' : 'waiting' };
  const u = await client.from('social_uploads').select('id,status,size_bytes,parts,error_message').eq('organization_id', org).eq('id', row.upload_id).single();
  if (u.error) throw Error('Não foi possível acompanhar o envio.');
  const { status, size_bytes: size, parts, error_message: message } = u.data;
  if (status === 'ready') return { state: 'ready', mediaId: u.data.id as string };
  if (status === 'processing') return { state: 'checking' };
  if (status === 'failed' || status === 'cancelled') return { state: 'failed', error: message ?? 'O envio foi interrompido.' };
  return { state: 'sending', percent: Math.min(100, Math.floor((parts as string[]).length * 8388608 / Number(size) * 100)) };
}

/** Finds the live code and checks again that who made it may still publish for this company. */
async function access(client: SupabaseClient, token: unknown): Promise<Row> {
  if (typeof token !== 'string' || !/^[\w-]{32}$/.test(token)) throw Error(late);
  const r = await client.from('social_phone_uploads').select(columns).eq('token_hash', hash(token)).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (r.error || !r.data) throw Error(late);
  const row = r.data as Row, org = row.organization_id;
  const company = await requireMetaCompanyAccess({ publishing: true, client, userId: row.created_by, companyId: org });
  if (!['owner', 'admin'].includes(company.role)) throw Error('Quem gerou este código não pode mais enviar vídeos para esta empresa.');
  await assertPublishingWrite({ client, organizationId: org });
  await assertOrganicPublishingAccess(client, org); await assertPublishingContract(org, client);
  return row;
}
export async function openPhoneUpload(client: SupabaseClient, token: unknown) {
  const row = await access(client, token);
  if (!row.opened_at) await client.from('social_phone_uploads').update({ opened_at: new Date().toISOString() }).eq('id', row.id);
  return { title: row.title };
}
export async function startPhoneUpload(client: SupabaseClient, token: unknown, body: Record<string, unknown>): Promise<SocialUploadView> {
  const row = await access(client, token), { size, hashes } = uploadManifest(body.size, body.hashes);
  const fingerprint = hash(`${size}:${hashes.join(':')}`);
  // Taken in one statement: two phones with the same code cannot send two videos.
  const taken = await client.from('social_phone_uploads').update({ fingerprint }).eq('id', row.id).gt('expires_at', new Date().toISOString()).or(`fingerprint.is.null,fingerprint.eq.${fingerprint}`).select('id').maybeSingle();
  if (taken.error || !taken.data) throw Error('Este código já recebeu outro vídeo. Gere outro no painel.');
  try {
    const upload = await startSocialUpload(client, row.organization_id, row.created_by, { ...body, keepFile: false });
    const linked = await client.from('social_phone_uploads').update({ upload_id: upload.id, expires_at: new Date(Date.now() + sendingMs).toISOString() }).eq('id', row.id);
    if (linked.error) throw Error('Não foi possível ligar o vídeo à publicação. Tente de novo.');
    return upload;
  } catch (error) {
    // Nothing was received, so the owner may still choose another file.
    if (!row.upload_id) await client.from('social_phone_uploads').update({ fingerprint: null }).eq('id', row.id).is('upload_id', null);
    throw error;
  }
}
async function own(client: SupabaseClient, token: unknown, id: unknown) {
  const row = await access(client, token);
  if (!row.upload_id || row.upload_id !== id) throw Error('Este envio não pertence a este código.');
  return { org: row.organization_id, id: row.upload_id };
}
export async function writePhoneUploadPart(client: SupabaseClient, token: unknown, id: unknown, part: number, bytes: Buffer) {
  const u = await own(client, token, id); return writeSocialUploadPart(client, u.org, u.id, part, bytes);
}
export async function completePhoneUpload(client: SupabaseClient, token: unknown, id: unknown) {
  const u = await own(client, token, id); return { org: u.org, upload: await completeSocialUpload(client, u.org, u.id) };
}
