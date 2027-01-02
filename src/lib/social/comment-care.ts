import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadAgentChannelAvailability } from '@/lib/agents/channel-availability-server';
import { readAgentResponsibleHumans } from '@/lib/agents/responsible-human';
import { getPublicAppUrl } from '@/lib/tracking/tracked-links';
import { processWhatsappHandoffNotification } from '@/lib/whatsapp/handoff-notifications';
import { isInternalSocialCompany } from '@/lib/meta/social-scope';
import type { TalkWay } from './comment-agent';
import { careOf } from './comment-prompt';
import { commentNetworkNames, isMetaCommentNetwork, type AnyCommentNetwork, type CommentPromise } from './comments-model';

/** What the agent promised in a comment: kept until somebody delivers it, and told to the person responsible for the agent. */
type Row = { id: string; organization_id: string; network: AnyCommentNetwork; comment_id: string; agent_id: string; author_name: string; comment_text: string; promise: string; via: 'direct' | 'whatsapp' | null; notice: string; notified_at: string | null; created_at: string };
const DAY = 86400000, ago = (ms: number) => new Date(Date.now() - ms).toISOString(), stamp = () => new Date().toISOString();
const columns = 'id,organization_id,network,comment_id,agent_id,author_name,comment_text,promise,via,notice,notified_at,created_at';

type Instance = { id: string; phone_number: string | null; metadata: Record<string, unknown> | null };
async function instancesOf(client: SupabaseClient, org: string) {
  const found = await client.from('whatsapp_instances').select('id,phone_number,metadata').eq('organization_id', org).eq('status', 'connected').not('phone_number', 'is', null).limit(50);
  if (found.error) throw Error('Não foi possível consultar os números de WhatsApp.');
  return found.data as Instance[];
}
/** The number of the agent itself. Another agent's number is never given to the public. */
export async function agentWhatsapp(client: SupabaseClient, org: string, agentId: string) {
  const digits = String((await instancesOf(client, org)).find(i => i.metadata?.agent_id === agentId)?.phone_number ?? '').replace(/\D/g, '');
  const local = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(digits);
  return local ? `(${local[1]}) ${local[2]}-${local[3]}` : digits.length >= 10 ? `+${digits}` : null;
}

/** The private inbox when it is really connected; otherwise the WhatsApp of the agent. */
export async function talkWay(client: SupabaseClient, org: string, agentId: string, network: AnyCommentNetwork, direct: boolean): Promise<TalkWay | null> {
  if (direct && (await loadAgentChannelAvailability(client, org))[network === 'instagram' ? 'instagram_direct' : 'facebook_messenger'].available) return { kind: 'direct' };
  const number = await agentWhatsapp(client, org, agentId);
  return number ? { kind: 'whatsapp', number } : null;
}

export async function keepPromise(client: SupabaseClient, input: { org: string; network: AnyCommentNetwork; agentId: string; comment: { id: string; author: string; text: string }; promise: string; via: 'direct' | 'whatsapp' | null }) {
  const saved = await client.from('social_comment_promises').upsert({ organization_id: input.org, network: input.network, comment_id: input.comment.id, agent_id: input.agentId, author_name: input.comment.author.slice(0, 200), comment_text: input.comment.text.slice(0, 1000), promise: input.promise.slice(0, 300), via: input.via }, { onConflict: 'organization_id,network,comment_id', ignoreDuplicates: true });
  if (saved.error) throw Error('Não foi possível guardar o que o agente prometeu.');
}
export async function promisesOf(client: SupabaseClient, org: string) {
  const found = await client.from('social_comment_promises').select(columns).eq('organization_id', org).eq('status', 'open').order('created_at', { ascending: false }).limit(200);
  if (found.error) throw Error('Não foi possível abrir o que os agentes prometeram.');
  return new Map((found.data as Row[]).map((r): [string, CommentPromise] => [`${r.network}:${r.comment_id}`, { text: r.promise, via: r.via, notice: r.notice, at: r.created_at }]));
}
export async function isPromised(client: SupabaseClient, org: string, network: AnyCommentNetwork, id: string) {
  const found = await client.from('social_comment_promises').select('id').eq('organization_id', org).eq('network', network).eq('comment_id', id).eq('status', 'open').maybeSingle();
  if (found.error) throw Error('Não foi possível conferir o que o agente prometeu.');
  return Boolean(found.data);
}
export async function closePromise(client: SupabaseClient, org: string, network: AnyCommentNetwork, id: unknown, user: string) {
  const saved = await client.from('social_comment_promises').update({ status: 'done', done_at: stamp(), done_by: user, updated_at: stamp() }).eq('organization_id', org).eq('network', network).eq('comment_id', String(id ?? '')).eq('status', 'open');
  if (saved.error) throw Error('Não foi possível concluir.');
}

/** One message for everything new of the same agent, so nobody is flooded. */
export function promiseNotice(agent: string, rows: Pick<Row, 'network' | 'author_name' | 'comment_text' | 'promise' | 'via'>[], url: string, reminder = false) {
  const many = rows.length > 1;
  return [
    reminder ? `*Ainda falta cumprir${many ? ` (${rows.length})` : ''}*` : `*${agent} precisa de você${many ? ` em ${rows.length} comentários` : ''}*`, '',
    ...rows.slice(0, 8).flatMap(r => [`${commentNetworkNames[r.network]}${r.author_name ? `, ${r.author_name}` : ''}: "${r.comment_text.replace(/\s+/g, ' ').slice(0, 200)}"`, `*Combinado:* ${r.promise}`, ...(r.via ? [`A pessoa foi chamada ${r.via === 'direct' ? `no ${r.network === 'facebook' ? 'Messenger' : 'Direct'}` : 'para o WhatsApp do agente'}.`] : []), '']),
    ...(rows.length > 8 ? [`E mais ${rows.length - 8} no painel.`, ''] : []),
    'Responda ou marque como resolvido:', url,
  ].join('\n');
}

/** The answer has to be on the network before anybody is asked to deliver what it promises. */
async function published(client: SupabaseClient, row: Row) {
  if (!isMetaCommentNetwork(row.network)) { const c = await client.from('social_comments').select('state').eq('organization_id', row.organization_id).eq('network', row.network).eq('comment_id', row.comment_id).maybeSingle(); return c.data?.state === 'answered'; }
  const runs = await client.from('agent_runs').select('id').eq('organization_id', row.organization_id).eq('metadata->>channel', `${row.network}_comments`).eq('metadata->>sourceCommentId', row.comment_id).eq('metadata->>meta_dispatch_status', 'sent').limit(1);
  return Boolean(runs.data?.length);
}
export async function sendPromiseNotices(client: SupabaseClient) {
  // The networks ask that what people wrote does not stay for more than 30 days.
  await client.from('social_comment_promises').delete().lt('created_at', ago(29 * DAY));
  await client.from('social_comment_promises').update({ notice: 'failed' }).eq('notice', 'sending').lt('updated_at', ago(10 * 60000));
  const base = () => client.from('social_comment_promises').select(columns).eq('status', 'open').order('created_at').limit(100);
  const [fresh, late] = await Promise.all([base().eq('notice', 'pending').gte('created_at', ago(3 * DAY)), base().eq('notice', 'sent').is('reminded_at', null).lt('notified_at', ago(DAY))]);
  if (fresh.error || late.error) throw Error('Não foi possível consultar o que os agentes prometeram.');
  let sent = 0;
  for (const [rows, reminder] of [[fresh.data as Row[], false], [late.data as Row[], true]] as const) {
    const groups = new Map<string, Row[]>();
    for (const r of rows) if (reminder || await published(client, r)) groups.set(`${r.organization_id}:${r.agent_id}`, [...(groups.get(`${r.organization_id}:${r.agent_id}`) ?? []), r]);
    for (const list of groups.values()) if (await tell(client, list, reminder).catch(() => false)) sent++;
  }
  return { sent };
}
const said = (v: unknown) => typeof v === 'string' ? v : '';
/** In the Direct and in the Messenger the person is waiting: the warning goes at once, and not again for the same conversation within the interval chosen for the agent. */
export async function warnAboutDirect(client: SupabaseClient, input: { org: string; agentId: string; metadata: Record<string, unknown>; pending: string }) {
  const agent = await client.from('agent_registry').select('name,persona_name,metadata').eq('id', input.agentId).maybeSingle(), numbers = numbersOf(agent.data?.metadata), all = await instancesOf(client, input.org), from = all.find(i => i.metadata?.agent_id === input.agentId) ?? all[0];
  if (!agent.data || !numbers || !from) return 'none';
  const place = input.metadata.channel === 'facebook_messenger' ? 'Messenger' : 'Instagram Direct', who = said(input.metadata.externalUsername);
  const text = [`*${agent.data.persona_name || agent.data.name} precisa de você*`, '', `${place}${who ? `, ${who}` : ''}: "${said(input.metadata.textContentPreview).replace(/\s+/g, ' ').slice(0, 300)}"`, `*Combinado:* ${input.pending}`, '', `Responda no ${place === 'Messenger' ? 'Messenger' : 'Direct'} ou no Atendimento do painel. O agente continua ajudando até você entrar.`].join('\n');
  return (await processWhatsappHandoffNotification({ client, data: { organizationId: input.org, whatsappInstanceId: from.id, agentId: input.agentId, conversationId: said(input.metadata.conversationId) || null, notificationNumbers: numbers, text, source: 'direct_promise' } })).status;
}
const numbersOf = (metadata: unknown) => readAgentResponsibleHumans(metadata).filter(p => p.notifyOperational).map(p => p.phone).join('\n');
async function tell(client: SupabaseClient, list: Row[], reminder: boolean) {
  const { organization_id: org, agent_id: agentId } = list[0];
  // Taken first: an interrupted message is never repeated alone.
  const mine = client.from('social_comment_promises').update(reminder ? { reminded_at: stamp(), updated_at: stamp() } : { notice: 'sending', updated_at: stamp() }).in('id', list.map(r => r.id)).eq('status', 'open');
  const taken = await (reminder ? mine.is('reminded_at', null) : mine.eq('notice', 'pending')).select(columns);
  const rows = (taken.data ?? []) as Row[]; if (taken.error || !rows.length) return false;
  const end = async (notice: string) => { if (!reminder) await client.from('social_comment_promises').update({ notice, notified_at: notice === 'sent' ? stamp() : null, updated_at: stamp() }).in('id', rows.map(r => r.id)).eq('notice', 'sending'); return notice === 'sent'; };
  const agent = await client.from('agent_registry').select('name,persona_name,metadata').eq('id', agentId).maybeSingle(), numbers = numbersOf(agent.data?.metadata);
  const all = await instancesOf(client, org), from = all.find(i => i.metadata?.agent_id === agentId) ?? all[0];
  if (!agent.data || !careOf(agent.data.metadata).warn || !numbers || !from) return end('none');
  const url = `${getPublicAppUrl()}/${await isInternalSocialCompany(client, org) ? 'admin' : 'dashboard'}/redes-sociais/comentarios`;
  const result = await processWhatsappHandoffNotification({ client, data: { organizationId: org, whatsappInstanceId: from.id, agentId, notificationNumbers: numbers, text: promiseNotice(agent.data.persona_name || agent.data.name, rows, url, reminder), source: 'comment_promise' } });
  return end(result.status === 'sent' ? 'sent' : result.status === 'skipped' ? 'none' : 'failed');
}
