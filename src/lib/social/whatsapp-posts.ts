import 'server-only';
import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { networkDay, shiftDay } from './performance-collect';
import { numberAgents, numberName, readWhatsappChannel } from './whatsapp-delivery';
import { siteVisitorDevice, siteVisitorName } from '@/lib/tracking/site-visitor-names';
import { pickedOptions } from './whatsapp-extra';
import { summarizeRoutines, summarizeWhatsappPosts, type RoutineStory, type WhatsappPerformance, type WhatsappPostResults, type WhatsappPostRow } from './whatsapp-posts-model';

type SiteVisitorClick = { visitor_cookie_id: string; lead_id: string | null; device_type: string | null; os: string | null; browser: string | null; city: string | null; region: string | null; last_seen_at: string };
const text = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const record = (v: unknown) => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
const messageId = /^[\w-]{8,80}$/;
type Instance = { id: string; organization_id: string };
/** The phone when WhatsApp gives it; in groups of hidden numbers, the internal code of the person. */
const personOf = (...v: unknown[]) => v.map(text).find(Boolean)?.replace(/:\d+(?=@)/, '') ?? '';
const coded = (instance: Instance, jid: string) => createHash('sha256').update(`${instance.organization_id}:${jid}`).digest('hex');
const phoneOf = (jid: string) => jid.endsWith('@s.whatsapp.net') && /^\d{8,20}@/.test(jid) ? jid.split('@')[0] : '';

/** Who read a message of a group. Only people with receipts on are told. */
export function readGroupReceipt(payload: Record<string, unknown>): { ids: string[]; readers: string[] } | null {
  const event = record(payload.event);
  if (!event || !text(event.Chat ?? event.chatid).endsWith('@g.us') || !Array.isArray(event.MessageIDs)) return null;
  const seen = (state: unknown) => /^(read|played)$/i.test(text(state));
  const readers = Array.isArray(event.Receipts) ? (event.Receipts as Record<string, unknown>[]).filter(r => seen(r.state)).map(r => personOf(r.participant_pn, r.participant, r.participant_lid))
    : event.IsFromMe !== true && seen(event.Type ?? payload.state) ? [personOf(event.sender_pn, event.Sender, event.sender_lid)] : [];
  const ids = event.MessageIDs.map(text).filter(id => messageId.test(id)).slice(0, 50), list = [...new Set(readers.filter(Boolean))].slice(0, 500);
  return ids.length && list.length ? { ids, readers: list } : null;
}
/** What someone did with a message of a group: reacted, answered, tapped a button, picked from a list or voted. */
export function readGroupAnswer(message: Record<string, unknown>): { id: string; kind: 'reaction' | 'reply' | 'choice'; person: string; name: string; answer: { id: string; text: string }; vote: boolean } | null {
  if (message.fromMe === true || !text(message.chatid).endsWith('@g.us')) return null;
  const type = text(message.messageType), person = personOf(message.sender_pn, message.sender, message.sender_lid), name = text(message.senderName).slice(0, 120);
  if (!person) return null;
  const found = (id: string, kind: 'reaction' | 'reply' | 'choice', answer = { id: '', text: '' }, vote = false) => messageId.test(id) ? { id, kind, person, name, answer, vote } : null;
  if (type === 'ReactionMessage') return text(message.text) ? found(text(message.reaction), 'reaction') : null;
  if (type === 'PollUpdateMessage') return found(text(message.quoted) || text(record(record(message.content)?.pollCreationMessageKey)?.ID), 'choice', { id: '', text: text(message.vote) }, true);
  if (text(message.buttonOrListid)) return found(text(message.quoted), 'choice', { id: text(message.buttonOrListid), text: text(message.text) });
  return text(message.quoted) ? found(text(message.quoted), 'reply') : null;
}
export async function recordGroupReceipt(client: SupabaseClient, instance: Instance, receipt: { ids: string[]; readers: string[] }) {
  const saved = await client.rpc('record_whatsapp_post_people', { p_instance: instance.id, p_ids: receipt.ids, p_kind: 'read', p_people: receipt.readers.map(r => ({ person: coded(instance, r) })) });
  if (saved.error) throw Error('Não foi possível guardar as leituras.');
}
export async function recordGroupAnswer(client: SupabaseClient, instance: Instance, a: NonNullable<ReturnType<typeof readGroupAnswer>>) {
  const who = { person: coded(instance, a.person), name: a.name, phone: phoneOf(a.person) };
  let people: Record<string, unknown>[] = [who];
  if (a.kind === 'choice') {
    const post = await client.from('whatsapp_outbound_deliveries').select('payload').eq('whatsapp_instance_id', instance.id).eq('provider_message_id', a.id).limit(1).maybeSingle();
    const choices = record(post.data?.payload)?.choices; if (!Array.isArray(choices)) return;
    const options = choices.filter((c): c is string => typeof c === 'string' && !c.startsWith('[')).map(c => c.split('|')[0]), picked = pickedOptions(options, a.answer);
    if (!picked.length && !a.vote) return;
    // A vote always carries everything the person has chosen now, so it replaces what was there.
    people = (picked.length ? picked : ['']).map(choice => ({ ...who, choice, replace: a.vote }));
  }
  const saved = await client.rpc('record_whatsapp_post_people', { p_instance: instance.id, p_ids: [a.id], p_kind: a.kind, p_people: people });
  if (saved.error) throw Error('Não foi possível guardar a resposta do grupo.');
}

const HOUR = 3600000;
/** Finds a value anywhere inside what the provider answered, whatever the spelling of its key. */
function dig(value: unknown, key: string, depth = 0): unknown {
  const r = record(value); if (!r || depth > 4) return undefined;
  for (const [k, v] of Object.entries(r)) if (k.toLowerCase().replace(/[_-]/g, '') === key && v !== null && v !== '') return v;
  for (const v of Object.values(r)) { const found = dig(v, key, depth + 1); if (found !== undefined) return found; }
  return undefined;
}
export type ChannelMessage = { ids: string[]; text: string; views: number | null; reactions: number | null };
export function readChannelMessages(data: unknown): ChannelMessage[] {
  const list = Array.isArray(data) ? data : ['response', 'messages', 'data', 'items'].map(k => record(data)?.[k]).find(Array.isArray) as unknown[] | undefined ?? [];
  return list.flatMap((m): ChannelMessage[] => {
    if (!record(m)) return [];
    const views = Number(dig(m, 'viewscount') ?? NaN), counts = record(dig(m, 'reactioncounts'));
    return [{ ids: ['messageid', 'id', 'serverid', 'messageserverid'].map(k => dig(m, k)).filter(v => typeof v === 'string' || typeof v === 'number').map(String),
      text: text(dig(m, 'caption')) || text(dig(m, 'text')) || text(dig(m, 'conversation')), views: Number.isFinite(views) ? views : null, reactions: counts ? Object.values(counts).reduce<number>((a, v) => a + (Number(v) || 0), 0) : null }];
  });
}
/** Brings the counts of groups up to date and asks the channels, whose views only WhatsApp has. */
export async function runDueWhatsappPosts(client: SupabaseClient, now = Date.now()) {
  const counted = await client.rpc('refresh_whatsapp_posts', {});
  if (counted.error) throw Error('Não foi possível atualizar os números dos grupos.');
  const back = await client.rpc('refresh_whatsapp_returns', {});
  if (back.error) throw Error('Não foi possível atualizar quem voltou.');
  const due = await client.from('whatsapp_post_stats').select('whatsapp_instance_id,key,target_jid,organization_id,title,message_ids,published_at,asked_at,views,reactions,curve')
    .eq('kind', 'channel').gte('published_at', new Date(now - 30 * 24 * HOUR).toISOString()).order('asked_at', { nullsFirst: true }).limit(200);
  if (due.error) throw Error('Não foi possível consultar os canais.');
  const channels = new Map<string, typeof due.data>();
  for (const r of due.data) { const wait = now - Date.parse(r.published_at) < 72 * HOUR ? HOUR : 12 * HOUR; if (r.asked_at && now - Date.parse(r.asked_at) < wait) continue; const k = `${r.whatsapp_instance_id}:${r.target_jid}`; channels.set(k, [...(channels.get(k) ?? []), r]); }
  let read = 0;
  for (const rows of [...channels.values()].slice(0, 10)) {
    const { whatsapp_instance_id: instance, target_jid: jid, organization_id: org } = rows[0], at = new Date(now).toISOString();
    // Marked first: a channel that fails waits for its next turn instead of taking everyone's.
    await client.from('whatsapp_post_stats').update({ asked_at: at }).eq('whatsapp_instance_id', instance).eq('target_jid', jid).in('key', rows.map(r => r.key));
    const messages = await readWhatsappChannel(client, org, instance, jid).then(readChannelMessages).catch(() => []);
    for (const r of rows) {
      const start = text(r.title).slice(0, 40), found = messages.find(m => m.ids.some(id => (r.message_ids as string[]).includes(id))) ?? (start.length >= 12 ? messages.find(m => m.text.startsWith(start)) : undefined);
      if (!found || (found.views === null && found.reactions === null)) continue;
      const views = found.views ?? r.views, reactions = found.reactions ?? r.reactions; read++;
      if (views !== r.views || reactions !== r.reactions) await client.from('whatsapp_post_stats').update({ views, reactions, changed_at: at, curve: [...(r.curve as unknown[]), [Math.round(now / 1000), views, null]].slice(-60) }).eq('whatsapp_instance_id', instance).eq('key', r.key).eq('target_jid', jid);
    }
  }
  return { updated: counted.data as number, channels: channels.size, read };
}

const columns = 'whatsapp_instance_id,key,target_jid,kind,origin,post_id,routine_id,title,place,published_at,audience,extra,options,reads,views,reactions,replies,clicks,clickers,answers,choices,returned,identified';
async function numbersOf(client: SupabaseClient, ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const found = await client.from('whatsapp_instances').select('id,display_name,phone_number,metadata').in('id', [...new Set(ids)]);
  const agents = await numberAgents(client, found.data ?? []);
  return Object.fromEntries((found.data ?? []).map(i => [i.id, numberName(i, agents.get(String(i.metadata?.agent_id ?? '')))]));
}
export async function whatsappPostPerformance(client: SupabaseClient, org: string, days: number, all: boolean, now = Date.now()): Promise<WhatsappPerformance> {
  const today = networkDay(now), instant = (day: string) => new Date(`${day}T00:00:00-03:00`).toISOString(), from = all ? '2000-01-01T00:00:00.000Z' : instant(shiftDay(today, -days)), before = all ? null : instant(shiftDay(today, -days * 2)), rows: WhatsappPostRow[] = [];
  for (;;) {
    const found = await client.from('whatsapp_post_stats').select(columns).eq('organization_id', org).gte('published_at', before ?? from).order('published_at').order('key').order('target_jid').range(rows.length, rows.length + 999);
    if (found.error) throw Error('Não foi possível consultar as postagens do WhatsApp.');
    rows.push(...(found.data as WhatsappPostRow[]).map(r => ({ ...r, published_at: new Date(r.published_at).toISOString() }))); if (found.data.length < 1000 || rows.length >= 20000) break;
  }
  const first = await client.from('whatsapp_post_stats').select('published_at').eq('organization_id', org).order('published_at').limit(1).maybeSingle(), since = first.data ? new Date(first.data.published_at).toISOString() : null;
  const stories = await client.from('social_stories').select('routine_id,published_at,metrics').eq('organization_id', org).not('routine_id', 'is', null).gte('published_at', from).order('published_at', { ascending: false }).limit(1000);
  const told: RoutineStory[] = (stories.data ?? []).map(s => { const v = (s.metrics as Record<string, unknown>)?.views; return { routine_id: s.routine_id as string, published_at: new Date(s.published_at).toISOString(), views: typeof v === 'number' ? v : null }; });
  const ids = [...new Set([...rows.map(r => r.routine_id), ...told.map(s => s.routine_id)].filter((v): v is string => Boolean(v)))];
  const [numbers, routines] = await Promise.all([numbersOf(client, rows.map(r => r.whatsapp_instance_id)), ids.length ? client.from('whatsapp_traffic_campaigns').select('id,name,status').eq('organization_id', org).in('id', ids) : { data: [] }]);
  const sum = (list: WhatsappPostRow[]) => summarizeWhatsappPosts(list, from, before && since && since <= before ? before : null, numbers, since);
  return { ...sum(rows), byOrigin: { publication: sum(rows.filter(r => r.origin === 'publication')), routine: sum(rows.filter(r => r.origin === 'routine')) },
    byRoutine: summarizeRoutines(rows, told, Object.fromEntries((routines.data ?? []).map(r => [r.id, { name: text(r.name), active: r.status === 'active' }])), from) };
}
/** Everything one publication or routine post got on WhatsApp, place by place, and who chose what. */
export async function whatsappPostResults(client: SupabaseClient, org: string, id: string): Promise<WhatsappPostResults> {
  const post = /^[a-f0-9-]{36}$/i.test(id); if (!post && !/^(social|campaign|carousel|poll)_[a-f0-9-]{36}$/i.test(id)) throw Error('Publicação inválida.');
  const base = client.from('whatsapp_post_stats').select(`${columns},message_ids`).eq('organization_id', org);
  const [found, status] = await Promise.all([(post ? base.eq('post_id', id) : base.like('key', `${id.replace(/_/g, '\\_')}%`)).order('place').limit(200),
    post ? client.from('social_stories').select('account_id,story_id,metrics').eq('organization_id', org).eq('target', 'whatsapp_status').eq('post_id', id).limit(200) : Promise.resolve({ data: [], error: null })]);
  if (found.error || status.error) throw Error('Não foi possível consultar os resultados do WhatsApp.');
  const rows = found.data as unknown as (WhatsappPostRow & { message_ids: string[] })[], numbers = await numbersOf(client, [...rows.map(r => r.whatsapp_instance_id), ...(status.data ?? []).map(s => s.account_id as string)]);
  const ids = rows.flatMap(r => r.message_ids), placeOf = new Map(rows.flatMap(r => r.message_ids.map(m => [m, r.place] as const)));
  const people = ids.length ? await client.from('whatsapp_post_people').select('message_id,choice,name,phone,at').in('whatsapp_instance_id', [...new Set(rows.map(r => r.whatsapp_instance_id))]).in('message_id', ids).eq('kind', 'choice').order('at', { ascending: false }).limit(300) : { data: [], error: null };
  const counts = new Map<string, number>(); for (const r of rows) for (const o of r.options) counts.set(o, (counts.get(o) ?? 0) + (r.choices[o] ?? 0));
  const byNumber = new Map<string, number | null>(); for (const s of status.data ?? []) { const v = (s.metrics as Record<string, unknown>)?.views; byNumber.set(s.account_id, typeof v === 'number' ? (byNumber.get(s.account_id) ?? 0) + v : byNumber.get(s.account_id) ?? null); }
  const { leads, visitors } = rows.some(r => r.clicks) ? await clickedPeople(client, org, rows) : { leads: [], visitors: [] };
  return {
    places: [...[...byNumber].map(([n, seen]) => ({ id: `status:${n}`, kind: 'status' as const, name: 'Status', number: numbers[n] ?? '', audience: null, seen, clicks: null, clickers: null, reactions: null, replies: null, answers: null, hasLink: false })),
      ...rows.map(r => ({ id: `${r.whatsapp_instance_id}:${r.target_jid}`, kind: r.kind, name: r.place || (r.kind === 'channel' ? 'Canal' : 'Grupo'), number: numbers[r.whatsapp_instance_id] ?? '', audience: r.audience, seen: r.kind === 'channel' ? r.views : r.reads, clicks: r.clicks, clickers: r.clickers, reactions: r.reactions, replies: r.replies, answers: r.answers, hasLink: r.clicks !== null }))],
    extra: rows.find(r => r.extra)?.extra ?? null, options: [...counts].map(([label, count]) => ({ label, count })),
    people: (people.data ?? []).map(p => ({ name: text(p.name) || 'Sem nome', phone: p.phone, choice: p.choice, place: placeOf.get(p.message_id) ?? '', at: p.at })), leads, visitors,
  };
}
/** Everyone who clicked, browser by browser, and the contacts recognised among them. */
async function clickedPeople(client: SupabaseClient, org: string, rows: { whatsapp_instance_id: string; target_jid: string; key: string; published_at: string }[]) {
  const sent = await client.from('whatsapp_outbound_deliveries').select('id,payload').eq('organization_id', org).in('whatsapp_instance_id', [...new Set(rows.map(r => r.whatsapp_instance_id))]).in('target', [...new Set(rows.map(r => r.target_jid))])
    .gte('created_at', new Date(Math.min(...rows.map(r => Date.parse(r.published_at))) - 1000).toISOString()).order('created_at').limit(500);
  const ids = (sent.data ?? []).filter(d => rows.some(r => text((d.payload as Record<string, unknown>)?.track_id).startsWith(r.key))).map(d => d.id); if (!ids.length) return { leads: [], visitors: [] };
  const links = await client.from('whatsapp_outbound_links').select('id').in('delivery_id', ids); if (!links.data?.length) return { leads: [], visitors: [] };
  const clicks = await client.from('whatsapp_link_clicks').select('lead_id,at,leads(id,display_name),site_visitors(visitor_cookie_id,lead_id,device_type,os,browser,city,region,last_seen_at)').in('link_id', links.data.map(l => l.id)).order('at', { ascending: false }).limit(300);
  const leads = new Map<string, { id: string; name: string; at: string }>(), visitors = new Map<string, WhatsappPostResults['visitors'][number]>();
  for (const c of (clicks.data ?? []) as unknown as { lead_id: string | null; at: string; leads: { display_name: string | null } | null; site_visitors: SiteVisitorClick | null }[]) {
    if (c.lead_id && !leads.has(c.lead_id)) leads.set(c.lead_id, { id: c.lead_id, name: text(c.leads?.display_name) || 'Contato', at: c.at });
    const v = c.site_visitors; if (!v) continue;
    // The list goes from the last click to the first, so the first one stays.
    visitors.set(v.visitor_cookie_id, { id: v.visitor_cookie_id, name: text(c.leads?.display_name) || siteVisitorName(v.visitor_cookie_id), device: siteVisitorDevice(v), place: [v.city, v.region].filter(Boolean).join(' / '), at: c.at,
      returned: Date.parse(v.last_seen_at) - Date.parse(c.at) >= 4 * HOUR, contact: Boolean(c.lead_id ?? v.lead_id) });
  }
  return { leads: [...leads.values()], visitors: [...visitors.values()].slice(0, 100) };
}
