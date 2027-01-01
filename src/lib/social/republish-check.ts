import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { socialNetworkVisible } from './policy';
import { contentReferenceKey as key, parseContentOrigin, type ContentReference } from './content-groups-model';
import { type SocialDraft, type Target } from './publishing-policy';
import { contentText } from './content-match';
import { likeness, type OriginFacts } from './republish-match';
import { canRepeat, isReadableNetwork, isRepublishNetwork, isRepublishTarget, networkNames, republishTargets, type RepublishDestination, type RepublishDestinations, type RepublishProgress, type RepublishTarget } from './republish-plan';
import { historyOf, postFacts } from './republish-source';
import { contentState } from './republish-state';

const known: Record<string, RepublishDestination> = {
  published: { state: 'published', note: 'Já publicado nesta rede.' },
  processing: { state: 'pending', note: 'Já há um envio em andamento para esta rede.' },
  queued: { state: 'pending', note: 'Já está na fila para esta rede.' },
  scheduled: { state: 'pending', note: 'Já está agendado para esta rede.' },
  uncertain: { state: 'pending', note: 'Um envio anterior não teve confirmação. Confira na rede antes de repetir.' },
  draft: { state: 'pending', note: 'Já existe um rascunho deste conteúdo para esta rede.' },
};
const strength = ['published', 'processing', 'queued', 'scheduled', 'uncertain', 'draft'];
/** Nothing could be read there, so the owner has to say it is not published. */
export const unread = 'unread';

/**
 * X charges for every post read, but the panel already keeps the whole profile and refreshes it once a day.
 * Null when that copy is missing, unfinished or old: then only the owner can tell.
 */
async function savedOnX(client: SupabaseClient, org: string, now = Date.now()) {
  const sync = await client.from('social_sync_state').select('account_id,connection_id,full_at,completed_at').eq('organization_id', org).eq('network', 'x');
  const accounts = sync.error ? [] : (sync.data ?? []).filter(a => a.connection_id);
  if (!accounts.length || accounts.some(a => !a.full_at || !(now - Date.parse(a.completed_at) < 2 * 86400000))) return null;
  const rows: { id: string; accountId: string; title: string; caption: string; timestamp: string }[] = [];
  for (let at = 0; at < 20000; at += 1000) {
    const r = await client.from('social_remote_posts').select('external_id,account_id,title,caption,posted_at').eq('organization_id', org).eq('network', 'x').in('account_id', accounts.map(a => a.account_id)).is('removed_at', null).order('posted_at', { ascending: false }).order('external_id').range(at, at + 999);
    if (r.error) return null;
    rows.push(...r.data.map(p => ({ id: p.external_id, accountId: p.account_id, title: p.title, caption: p.caption, timestamp: p.posted_at })));
    if (r.data.length < 1000) return rows;
  }
  return null;
}

/** A description repeated in three or more posts of the same profile is a standard text: it says nothing about which video this is. */
async function ownTexts(client: SupabaseClient, org: string, refs: ContentReference[], texts: string[]) {
  const networks = [...new Set(refs.map(r => r.network))];
  const saved = await Promise.all(networks.map(n => client.from('social_remote_posts').select('external_id,title,caption').eq('organization_id', org).eq('network', n).in('account_id', refs.filter(r => r.network === n).map(r => r.accountId)).order('posted_at', { ascending: false }).limit(1000)));
  const standard = new Set<string>();
  for (const r of saved) {
    const uses = new Map<string, number>();
    for (const p of r.error ? [] : r.data ?? []) for (const t of new Set([contentText(p.title), contentText(p.caption)])) uses.set(t, (uses.get(t) ?? 0) + 1);
    for (const [t, n] of uses) if (n >= 3) standard.add(t);
  }
  return texts.filter(t => !standard.has(contentText(t)));
}

/** The answer for each network: free, taken, or in doubt with what caused the doubt. */
export async function republishDestinations(client: SupabaseClient, org: string, raw: { origin?: unknown; networks?: unknown; mediaId?: unknown; use?: unknown; cleared?: unknown }, report: (p: RepublishProgress) => void = () => {}, limitMs = 90000): Promise<{ destinations: RepublishDestinations }> {
  const origin = parseContentOrigin(raw.origin);
  if (!Array.isArray(raw.networks) || raw.networks.length > republishTargets.length || raw.networks.some(n => !isRepublishTarget(n))) throw Error('Escolha as redes.');
  const networks = [...new Set(raw.networks as RepublishTarget[])], cleared = (raw.cleared ?? {}) as Partial<Record<Target, unknown>>;
  report({ step: 'networks', text: 'Conferindo publicações, fila e agendamentos deste conteúdo' });
  const state = await contentState(client, org, origin), result: RepublishDestinations = {};
  for (const n of networks) { const found = strength.find(s => state.targets.some(t => t.target === n && t.state === s)); if (found) result[n] = known[found]; }
  // What lasts 24 hours may go again: only one still on its way closes the place.
  for (const n of networks.filter(canRepeat)) if (!result[n] || ['published', 'uncertain'].includes(strength.find(s => state.targets.some(t => t.target === n && t.state === s)) ?? '')) result[n] = { state: 'free', note: result[n] ? 'Já saiu aqui antes. Pode sair de novo.' : '' };
  // The file came from a post of this network, so the content is there even when nobody grouped the two.
  if (raw.use) { const [ref] = parseContentOrigin([raw.use]); if (networks.some(n => n === ref.network)) result[ref.network] = known.published; }
  if (typeof raw.mediaId === 'string' && raw.mediaId) {
    const file = await client.from('content_pipeline_items').select('metadata').eq('organization_id', org).eq('id', raw.mediaId).maybeSingle();
    if (file.error) throw Error('Não foi possível conferir de onde veio este arquivo.');
    const at = file.data?.metadata?.source_network; if (isRepublishNetwork(at) && networks.includes(at)) result[at] = known.published;
  }
  const open = networks.filter(n => !result[n]);
  if (!open.length) return { destinations: result };

  const refs = [...new Map([...origin, ...state.refs.filter(r => isReadableNetwork(r.network) && socialNetworkVisible(r.network))].map(r => [key(r), r])).values()], own: OriginFacts = { texts: [], times: [] };
  await Promise.all(refs.map(async (ref: ContentReference) => { try { const f = await postFacts(client, org, ref); own.texts.push(f.title, f.caption); const t = Date.parse(f.timestamp); if (Number.isFinite(t)) own.times.push(t); } catch { /* another reference may answer */ } }));
  own.texts = await ownTexts(client, org, refs, own.texts);
  const local = await client.from('social_posts').select('id,state,draft,created_at,scheduled_for').eq('organization_id', org).in('state', ['draft', 'approved']).order('created_at', { ascending: false }).limit(500);
  if (local.error) throw Error('Não foi possível conferir o que já foi preparado.');
  const matches: Partial<Record<Target, { id: string; date: string; title: string }[]>> = {}, add = (n: Target, id: string, date: string, title: string) => { (matches[n] ??= []).push({ id, date, title: title.slice(0, 120) }); };
  const twins = local.data.filter(p => !state.posts.includes(p.id)).filter(p => { const d = p.draft as SocialDraft; return open.some(n => d.targets?.includes(n)) && (typeof raw.mediaId === 'string' && [d.mediaId, ...Object.values(d.mediaIds ?? {})].includes(raw.mediaId) || likeness({ title: d.title, caption: d.caption, timestamp: '' }, own) === 'text'); }).slice(0, 50);
  const sent = twins.length ? await client.from('social_deliveries').select('post_id,target,status,provider_id').eq('organization_id', org).in('post_id', twins.map(p => p.id)) : { data: [], error: null };
  if (sent.error) throw Error('Não foi possível conferir o que já foi preparado.');
  for (const p of twins) for (const n of open) {
    const d = (sent.data ?? []).find(d => d.post_id === p.id && d.target === n);
    if (p.state === 'draft' ? p.draft.targets.includes(n) : d && !['failed', 'cancelled'].includes(d.status)) add(n, d?.provider_id ?? `post:${p.id}`, p.scheduled_for ?? p.created_at, p.draft.title || p.draft.caption || '');
  }
  // The profile of X is never swept just to compare: what the panel keeps of it answers.
  const compares = own.texts.some(Boolean) || own.times.length > 0, onX = open.includes('x') && compares ? await savedOnX(client, org) : null;
  for (const e of onX ?? []) if (!refs.some(r => r.network === 'x' && r.id === e.id) && !matches.x?.some(m => m.id === e.id) && likeness(e, own)) add('x', e.id, e.timestamp, e.title || e.caption);
  const readable: Target[] = open.filter(n => n !== 'x' && isReadableNetwork(n));
  const history = compares ? await historyOf(client, org, readable, n => report({ step: 'networks', text: `Procurando este conteúdo nas redes que faltam · ${n} publicações lidas` }), limitMs) : { entries: [], incomplete: readable as Target[] };
  for (const e of history.entries) if (open.some(n => n === e.network) && !refs.some(r => key(r) === key(e)) && !matches[e.network]?.some(m => m.id === e.id) && likeness(e, own)) add(e.network, e.id, e.timestamp, e.title || e.caption);
  for (const n of open) {
    const list = (matches[n] ?? []).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), blind = n === 'x' ? !onX : !readable.includes(n) || history.incomplete.includes(n);
    const answered = Array.isArray(cleared[n]) ? cleared[n] as unknown[] : [], left = list.filter(m => !answered.includes(m.id));
    if (left.length) result[n] = { state: 'doubt', note: 'Encontrei uma publicação parecida nesta rede. Diga se é o mesmo conteúdo.', matches: left.slice(0, 3), ids: left.slice(0, 200).map(m => m.id) };
    // Someone who already looked at that profile and answered is not asked twice.
    else if (blind && !answered.length) result[n] = { state: 'doubt', matches: [], ids: [unread], note: n === 'whatsapp_channel' ? 'O painel não lê o que já está no canal. Confirme que este conteúdo ainda não está lá.' : n === 'x' ? 'Ainda não tenho a lista completa do X. Confirme que este conteúdo ainda não está lá.' : `Não consegui ler todo o perfil do ${networkNames[n]}. Confirme que este conteúdo ainda não está lá.` };
    else result[n] = { state: 'free', note: '' };
  }
  return { destinations: result };
}
