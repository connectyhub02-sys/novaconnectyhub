import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { commentRules } from './comment-rules';
import { commentNetworks, metaCommentNetworks, type AnyCommentNetwork, type MetaCommentNetwork } from './comments-model';
import type { CommentAutomationResult, CommentPerformance } from './comment-performance-model';
import { isCareRule } from './comment-prompt';
import { commentLinkTag } from './comment-links';
import { networkDay, shiftDay } from './performance-collect';

type Json = Record<string, unknown>;
type Run = { id: string; run_status: string; channel: string; sent: string | null; sent_at: string | null; kind: string | null; comment: string | null; conversation: string | null; recipient: string | null; reason: string | null; rule: Json | null; follow: Json | null };
type Message = { id: string; conversation_id: string; direction: string; message_type: string | null; provider_message_id: string; occurred_at: string; manual: string | null; delivery: string | null; comment: string | null; item: string | null };
type Click = { automation: string | null; lead: string | null; visitor: string | null; ip: string | null };
const PAGE = 1000, LIMIT = 20;
const obj = (v: unknown): Json => v && typeof v === 'object' && !Array.isArray(v) ? v as Json : {};

async function every<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
  const rows: T[] = [];
  for (let page = 0; page < LIMIT; page++) {
    const found = await read(page * PAGE, page * PAGE + PAGE - 1);
    if (found.error) throw Error('Não foi possível consultar os comentários.');
    rows.push(...(found.data as T[])); if ((found.data as T[]).length < PAGE) break;
  }
  return rows;
}
const networkOf = (channel: string): MetaCommentNetwork => channel.startsWith('instagram') ? 'instagram' : 'facebook';

/** Comments, private messages and clicks in the period, from what is stored. */
export async function commentPerformance(client: SupabaseClient, org: string, days: number, all: boolean, now = Date.now()): Promise<CommentPerformance> {
  const from = all ? '2000-01-01T00:00:00.000Z' : new Date(`${shiftDay(networkDay(now), -days)}T00:00:00-03:00`).toISOString();
  const [runs, messages, read, clicks, current] = await Promise.all([
    every<Run>((a, b) => client.from('agent_runs').select('id,run_status,channel:metadata->>channel,sent:metadata->>meta_dispatch_status,sent_at:metadata->>meta_dispatched_at,kind:metadata->>meta_dispatch_target_kind,comment:metadata->>sourceCommentId,conversation:metadata->>conversationId,recipient:metadata->>social_private_recipient_id,reason:metadata->>social_agent_cancelled_reason,rule:metadata->comment_automation,follow:metadata->social_follow_up')
      .eq('organization_id', org).in('metadata->>channel', ['instagram_comments', 'facebook_comments', 'instagram_direct', 'facebook_messenger']).gte('created_at', from).order('created_at').order('id').range(a, b)),
    every<Message>((a, b) => client.from('conversation_messages').select('id,conversation_id,direction,message_type,provider_message_id,occurred_at,manual:payload->>manual_inbox_reply,delivery:payload->>delivery_status,comment:payload->>source_comment_id,item:payload->value->>item')
      .eq('organization_id', org).eq('provider', 'meta').gte('occurred_at', from).order('occurred_at').order('id').range(a, b)),
    every<{ network: AnyCommentNetwork; state: string; reply_by: string | null }>((a, b) => client.from('social_comments').select('network,state,reply_by').eq('organization_id', org).gte('published_at', from).order('comment_id').range(a, b)),
    every<Click>((a, b) => client.from('intelligence_events').select('automation:payload->>automation_id,lead:payload->>lead_id,visitor:payload->>visitor_cookie_id,ip:payload->>ip_address').eq('organization_id', org).contains('tags', ['tracked_link_click', commentLinkTag]).gte('occurred_at', from).order('occurred_at').order('id').range(a, b)),
    commentRules(client, org),
  ]);
  const sent = runs.filter(r => r.sent === 'sent');

  // Comments: one answer per comment, whoever gave it. Likes arrive in the same place and are not comments.
  const received = new Map<string, MetaCommentNetwork>();
  for (const m of messages) if (m.direction === 'inbound' && m.message_type === 'comment' && (!m.item || m.item === 'comment')) { const at = m.provider_message_id.indexOf(':'); received.set(m.provider_message_id.slice(at + 1), networkOf(m.provider_message_id)); }
  const byPerson = new Set(messages.filter(m => m.manual === 'true' && m.delivery === 'sent' && m.comment && received.has(m.comment)).map(m => m.comment!));
  const byAgent = new Set(sent.filter(r => r.channel.endsWith('comments') && r.comment && received.has(r.comment) && !byPerson.has(r.comment)).map(r => r.comment!));
  const meta = metaCommentNetworks.map(network => { const mine = (ids: Iterable<string>) => [...ids].filter(id => received.get(id) === network).length; return { network, received: mine(received.keys()), agent: mine(byAgent), person: mine(byPerson) }; });
  const others = commentNetworks.map(network => { const rows = read.filter(r => r.network === network), answered = rows.filter(r => r.state === 'answered'); return { network, received: rows.length, agent: answered.filter(r => r.reply_by === 'agent').length, person: answered.filter(r => r.reply_by !== 'agent').length }; });

  // Direct and Messenger. Every private text that arrived belongs to a conversation of these two channels.
  const inbound = messages.filter(m => m.direction === 'inbound' && m.message_type !== 'comment'), ids = [...new Set(messages.map(m => m.conversation_id).filter(Boolean))], talks = new Map<string, { channel: string; person: string | null }>();
  for (let i = 0; i < ids.length; i += 80) {
    const found = await client.from('conversations').select('id,channel,person:metadata->>external_user_id').eq('organization_id', org).in('id', ids.slice(i, i + 80));
    if (found.error) throw Error('Não foi possível consultar as conversas do Direct.');
    for (const c of found.data as { id: string; channel: string; person: string | null }[]) if (c.channel === 'instagram_direct' || c.channel === 'facebook_messenger') talks.set(c.id, c);
  }
  const wrote = new Map<string, number[]>(), personWrote = new Map<string, number[]>();
  for (const m of inbound) { const talk = talks.get(m.conversation_id); if (!talk) continue; const at = Date.parse(m.occurred_at); wrote.set(m.conversation_id, [...(wrote.get(m.conversation_id) ?? []), at]); if (talk.person) { const key = `${networkOf(talk.channel)}:${talk.person}`; personWrote.set(key, [...(personWrote.get(key) ?? []), at]); } }
  const agentTalks = new Set(sent.filter(r => !r.channel.endsWith('comments') && !r.follow && r.conversation).map(r => r.conversation!)), personTalks = new Set(messages.filter(m => m.manual === 'true' && m.delivery === 'sent' && talks.has(m.conversation_id)).map(m => m.conversation_id));
  const direct = metaCommentNetworks.map(network => { const mine = [...wrote.keys()].filter(id => networkOf(talks.get(id)!.channel) === network); return { network, talks: mine.length, answered: mine.filter(id => agentTalks.has(id) || personTalks.has(id)).length, agent: mine.filter(id => agentTalks.has(id)).length, person: mine.filter(id => personTalks.has(id)).length }; });
  const after = (times: number[] | undefined, at: string | null) => Boolean(at && times?.some(t => t > Date.parse(at)));
  const followed = sent.filter(r => r.follow);

  // Each automation: what it sent, who answered and who touched the button.
  const rules = new Map<string, CommentAutomationResult & { people: Set<string>; answered: Set<string>; taps: Set<string> }>();
  const row = (id: string, network: MetaCommentNetwork, name: string, active: boolean) => { let r = rules.get(id); if (!r) rules.set(id, r = { id, name, network, active, sent: 0, replied: 0, clicks: 0, clickers: 0, people: new Set(), answered: new Set(), taps: new Set() }); return r; };
  for (const r of [...current.rules, ...current.links]) if (r.action === 'private_message') row(r.id, r.platform, r.name || 'Automação', r.enabled);
  for (const r of sent) {
    const rule = obj(r.rule); if (r.kind !== 'private_comment_reply' || typeof rule.id !== 'string') continue;
    const to = row(rule.id, networkOf(r.channel), String(rule.name || 'Automação'), isCareRule({ id: rule.id })); to.sent++;
    if (r.recipient && after(personWrote.get(`${to.network}:${r.recipient}`), r.sent_at)) to.answered.add(r.recipient);
  }
  for (const c of clicks) { const to = c.automation ? rules.get(c.automation) : undefined; if (!to) continue; to.clicks++; to.taps.add(c.lead ?? c.visitor ?? c.ip ?? 'desconhecido'); }
  return { networks: [...meta, ...others], direct, doubts: runs.filter(r => r.reason === 'intent_unsure').length,
    followUps: { sent: followed.length, replied: followed.filter(r => after(wrote.get(r.conversation ?? ''), r.sent_at)).length },
    automations: [...rules.values()].map(({ people, answered, taps, ...r }) => { void people; return { ...r, replied: answered.size, clickers: taps.size }; }).sort((a, b) => b.sent - a.sent || Number(b.active) - Number(a.active)) };
}
