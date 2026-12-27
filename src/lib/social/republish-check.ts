import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { contentReferenceKey as key, parseContentOrigin, type ContentReference } from './content-groups-model';
import { type SocialDraft, type Target } from './publishing-policy';
import { likeness, type OriginFacts } from './republish-match';
import { isReadableNetwork, isRepublishNetwork, isRepublishTarget, networkNames, republishTargets, type RepublishDestination, type RepublishDestinations, type RepublishProgress, type RepublishTarget } from './republish-plan';
import { isMoment } from './video-parts';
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

/** The answer for each network: free, taken, or in doubt with what caused the doubt. */
export async function republishDestinations(client: SupabaseClient, org: string, raw: { origin?: unknown; networks?: unknown; mediaId?: unknown; use?: unknown; cleared?: unknown }, report: (p: RepublishProgress) => void = () => {}, limitMs = 90000): Promise<{ destinations: RepublishDestinations }> {
  const origin = parseContentOrigin(raw.origin);
  if (!Array.isArray(raw.networks) || raw.networks.length > republishTargets.length || raw.networks.some(n => !isRepublishTarget(n))) throw Error('Escolha as redes.');
  const networks = [...new Set(raw.networks as RepublishTarget[])], cleared = (raw.cleared ?? {}) as Partial<Record<Target, unknown>>;
  report({ step: 'networks', text: 'Conferindo publicações, fila e agendamentos deste conteúdo' });
  const state = await contentState(client, org, origin), result: RepublishDestinations = {};
  for (const n of networks) { const found = strength.find(s => state.targets.some(t => t.target === n && t.state === s)); if (found) result[n] = known[found]; }
  // What lasts 24 hours may go again: only one still on its way closes the place.
  for (const n of networks.filter(isMoment)) if (!result[n] || ['published', 'uncertain'].includes(strength.find(s => state.targets.some(t => t.target === n && t.state === s)) ?? '')) result[n] = { state: 'free', note: result[n] ? 'Já saiu aqui antes. Pode sair de novo.' : '' };
  // The file came from a post of this network, so the content is there even when nobody grouped the two.
  if (raw.use) { const [ref] = parseContentOrigin([raw.use]); if (networks.some(n => n === ref.network)) result[ref.network] = known.published; }
  if (typeof raw.mediaId === 'string' && raw.mediaId) {
    const file = await client.from('content_pipeline_items').select('metadata').eq('organization_id', org).eq('id', raw.mediaId).maybeSingle();
    if (file.error) throw Error('Não foi possível conferir de onde veio este arquivo.');
    const at = file.data?.metadata?.source_network; if (isRepublishNetwork(at) && networks.includes(at)) result[at] = known.published;
  }
  const open = networks.filter(n => !result[n]);
  if (!open.length) return { destinations: result };

  const refs = [...new Map([...origin, ...state.refs.filter(r => isReadableNetwork(r.network))].map(r => [key(r), r])).values()], own: OriginFacts = { texts: [], times: [] };
  await Promise.all(refs.map(async (ref: ContentReference) => { try { const f = await postFacts(client, org, ref); own.texts.push(f.title, f.caption); const t = Date.parse(f.timestamp); if (Number.isFinite(t)) own.times.push(t); } catch { /* another reference may answer */ } }));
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
  // X charges for every post read, so its profile is never swept just to compare.
  const readable: Target[] = open.filter(n => n !== 'x' && isReadableNetwork(n));
  const history = own.texts.some(Boolean) || own.times.length ? await historyOf(client, org, readable, n => report({ step: 'networks', text: `Procurando este conteúdo nas redes que faltam · ${n} publicações lidas` }), limitMs) : { entries: [], incomplete: readable as Target[] };
  for (const e of history.entries) if (open.some(n => n === e.network) && !refs.some(r => key(r) === key(e)) && !matches[e.network]?.some(m => m.id === e.id) && likeness(e, own)) add(e.network, e.id, e.timestamp, e.title || e.caption);
  for (const n of open) {
    const list = (matches[n] ?? []).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), blind = !readable.includes(n) || history.incomplete.includes(n);
    const answered = Array.isArray(cleared[n]) ? cleared[n] as unknown[] : [], left = list.filter(m => !answered.includes(m.id));
    if (left.length) result[n] = { state: 'doubt', note: 'Encontrei uma publicação parecida nesta rede. Diga se é o mesmo conteúdo.', matches: left.slice(0, 3), ids: left.slice(0, 200).map(m => m.id) };
    // Someone who already looked at that profile and answered is not asked twice.
    else if (blind && !answered.length) result[n] = { state: 'doubt', matches: [], ids: [unread], note: n === 'whatsapp_channel' ? 'O painel não lê o que já está no canal. Confirme que este conteúdo ainda não está lá.' : n === 'x' ? 'O X cobra por leitura, então não procurei no perfil. Confirme que este conteúdo ainda não está lá.' : `Não consegui ler todo o perfil do ${networkNames[n]}. Confirme que este conteúdo ainda não está lá.` };
    else result[n] = { state: 'free', note: '' };
  }
  return { destinations: result };
}
