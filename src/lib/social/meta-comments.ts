import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { reviewClientSocialApproval } from '@/lib/client-os/social-approvals';
import type { ClientCompany } from '@/lib/client-os/companies';
import { commentTokenFor, inboxAsset, loadInboxContext } from '@/lib/meta/inbox-content';
import { sendInboxReply } from '@/lib/meta/inbox-reply';
import { stableCommentRunId } from '@/lib/meta/social-agent-queue';
import { commentAgents, writeCommentReply } from './comment-agent';
import { closePromise, isPromised } from './comment-care';
import { cleanReply, commentReplyLimit, metaCommentNetworks, type CommentRow, type CommentState, type MetaCommentNetwork } from './comments-model';

/** Comments of Instagram and Facebook, delivered by the network and kept in Atendimento, in the shape of the comments screen. */
type Json = Record<string, unknown>;
export type CommentRun = { id: string; run_status: string; error_message: string | null; metadata: Json | null };
type Message = { id: string; conversation_id: string; text_content: string | null; occurred_at: string; provider_message_id: string; payload: Json | null };
type Manual = { conversation_id: string; text_content: string | null; occurred_at: string; payload: Json | null };
const DAY = 86400000, obj = (v: unknown): Json => v && typeof v === 'object' && !Array.isArray(v) ? v as Json : {}, str = (v: unknown) => typeof v === 'string' && v ? v : null;
const channel = (n: MetaCommentNetwork) => `${n}_comments`;

/** One run is one answer: what became of it. */
export function runState(run: CommentRun | undefined): CommentState | null {
  if (!run) return null;
  const m = obj(run.metadata), sent = str(m.meta_dispatch_status);
  if (run.run_status === 'queued' || run.run_status === 'running') return 'writing';
  if (run.run_status === 'needs_approval') return 'draft';
  if (run.run_status === 'cancelled') return 'open';
  if (run.run_status === 'failed') return 'failed';
  return sent === 'sent' ? 'answered' : sent === 'failed' || sent === 'blocked' ? 'failed' : 'sending';
}
/** What the comment looks like, from the private message, the public answer and what a person did. */
export function commentAnswer(first: CommentRun | undefined, second: CommentRun | undefined, manual: Manual | undefined, aside: boolean | null): Pick<CommentRow, 'state' | 'reply_text' | 'reply_by' | 'replied_at' | 'note' | 'direct_text' | 'private'> {
  const a = obj(first?.metadata), firstPrivate = obj(a.comment_automation).action === 'private_message', firstState = runState(first);
  const words = (m: Json) => str(m.social_approved_reply_text) ?? str(m.social_suggested_reply_text);
  const direct_text = firstPrivate && firstState === 'answered' ? words(a) : null, base = { direct_text, private: false };
  const status = str(obj(manual?.payload).delivery_status);
  if (manual && status !== 'failed') return { ...base, state: status === 'sent' ? 'answered' : 'uncertain', reply_text: manual.text_content, reply_by: 'person', replied_at: manual.occurred_at, note: status === 'sent' ? null : 'A rede não confirmou o envio. Confira na publicação.' };
  // The public answer comes after the private one; until it exists, the private one tells the state.
  const run = second ?? first, m = obj(run?.metadata), state = runState(run) ?? 'open', only = !second && firstPrivate;
  if (aside && ['open', 'failed'].includes(state)) return { ...base, state: 'skipped', reply_text: null, reply_by: null, replied_at: null, note: null };
  if (aside === null && m.social_agent_cancelled_reason === 'comment_skipped') return { ...base, state: 'skipped', reply_text: null, reply_by: null, replied_at: null, note: str(m.comment_skip_note) ?? 'O agente achou que não precisa de resposta.' };
  const note = state === 'open' && m.social_agent_cancelled_reason === 'intent_unsure' ? 'O agente ficou em dúvida se a pessoa pediu a automação. Nada foi enviado.' : state !== 'failed' ? null : second && direct_text ? 'A mensagem foi para o direct, mas a resposta pública não saiu.' : (str(m.meta_dispatch_error) ?? run?.error_message ?? 'A resposta não saiu.').slice(0, 280);
  if (state === 'answered' && only) return { ...base, state, reply_text: null, reply_by: 'agent', replied_at: str(m.meta_dispatched_at), note };
  return { ...base, private: only && ['draft', 'sending', 'failed'].includes(state), state, reply_text: state === 'open' || state === 'writing' ? null : words(m), reply_by: state === 'answered' ? m.social_approved_by ? 'person' : 'agent' : null, replied_at: state === 'answered' ? str(m.meta_dispatched_at) : null, note };
}

async function inParts<T>(ids: string[], read: (part: string[]) => PromiseLike<{ data: unknown; error: unknown }>) {
  const rows: T[] = [];
  for (let i = 0; i < ids.length; i += 80) { const r = await read(ids.slice(i, i + 80)); if (r.error) throw Error('Não foi possível abrir os comentários do Instagram e do Facebook.'); rows.push(...(r.data as T[])); }
  return rows;
}
/** Likes on a Page post arrive in the same feed and are kept with the comments. */
const onlyComments = 'payload->value->>item.is.null,payload->value->>item.eq.comment';
const messageColumns = 'id,conversation_id,text_content,occurred_at,provider_message_id,payload';

async function build(client: SupabaseClient, org: string, messages: Message[]): Promise<CommentRow[]> {
  if (!messages.length) return [];
  const runIds = messages.flatMap(m => [stableCommentRunId(org, m.provider_message_id), stableCommentRunId(org, `${m.provider_message_id}:public`)]), talks = [...new Set(messages.map(m => m.conversation_id))];
  const [runs, conversations, manual] = await Promise.all([
    inParts<CommentRun>(runIds, ids => client.from('agent_runs').select('id,run_status,error_message,metadata').eq('organization_id', org).in('id', ids)),
    inParts<{ id: string; metadata: Json | null }>(talks, ids => client.from('conversations').select('id,metadata').eq('organization_id', org).in('id', ids)),
    inParts<Manual>(talks, ids => client.from('conversation_messages').select('conversation_id,text_content,occurred_at,payload').eq('organization_id', org).eq('direction', 'outbound').in('conversation_id', ids).eq('payload->>manual_inbox_reply', 'true').order('occurred_at', { ascending: true }).limit(1000)),
  ]);
  const postIds = [...new Set(messages.map(m => postOf(m)).filter((v): v is string => Boolean(v)))];
  const posts = await inParts<{ external_id: string; title: string; caption: string; permalink: string | null }>(postIds, ids => client.from('social_remote_posts').select('external_id,title,caption,permalink').eq('organization_id', org).in('network', [...metaCommentNetworks]).in('external_id', ids));
  const runOf = new Map(runs.map(r => [r.id, r])), talkOf = new Map(conversations.map(c => [c.id, obj(c.metadata)])), titleOf = new Map(posts.map(p => [p.external_id, p])), answerOf = new Map(manual.map(m => [String(obj(m.payload).source_comment_id), m]));
  return messages.map(m => {
    const at = m.provider_message_id.indexOf(':'), id = m.provider_message_id.slice(at + 1), network: MetaCommentNetwork = m.provider_message_id.startsWith('instagram') ? 'instagram' : 'facebook', value = obj(obj(m.payload).value), post = postOf(m) ?? '', known = titleOf.get(post), parent = str(value.parent_id);
    return { network, comment_id: id, post_id: post, post_title: (known?.title || known?.caption || '').split('\n')[0].slice(0, 300), parent_id: parent && parent !== post ? parent : null,
      author_name: str(talkOf.get(m.conversation_id)?.external_username) ?? str(obj(value.from).username) ?? str(obj(value.from).name) ?? '', text_content: m.text_content ?? '', permalink: known?.permalink ?? null, can_reply: /^\d+(_\d+)?$/.test(id) && Boolean(post), published_at: m.occurred_at,
      ...commentAnswer(runOf.get(stableCommentRunId(org, m.provider_message_id)), runOf.get(stableCommentRunId(org, `${m.provider_message_id}:public`)), answerOf.get(id), typeof obj(m.payload).comment_aside === 'boolean' ? obj(m.payload).comment_aside === true : null) };
  });
}
function postOf(m: Message) { const v = obj(obj(m.payload).value); return str(v.post_id) ?? str(v.media_id) ?? str(obj(v.media).id); }

export async function metaCommentRows(client: SupabaseClient, org: string) {
  const lists = await Promise.all(metaCommentNetworks.map(n => client.from('conversation_messages').select(messageColumns).eq('organization_id', org).eq('provider', 'meta').eq('message_type', 'comment').eq('direction', 'inbound').or(onlyComments).like('provider_message_id', `${channel(n)}:%`)
    .gte('occurred_at', new Date(Date.now() - 90 * DAY).toISOString()).order('occurred_at', { ascending: false }).limit(200)));
  if (lists.some(l => l.error)) throw Error('Não foi possível abrir os comentários do Instagram e do Facebook.');
  return build(client, org, lists.flatMap(l => l.data as Message[]));
}
async function one(client: SupabaseClient, org: string, network: MetaCommentNetwork, id: unknown) {
  const found = typeof id === 'string' && id.length <= 200 ? await client.from('conversation_messages').select(messageColumns).eq('organization_id', org).eq('provider', 'meta').eq('direction', 'inbound').eq('provider_message_id', `${channel(network)}:${id}`).limit(1).maybeSingle() : null;
  if (!found || found.error || !found.data) throw Error('Comentário não encontrado. Atualize a lista.');
  const message = found.data as Message, [row] = await build(client, org, [message]), key = message.provider_message_id;
  const waiting = await client.from('agent_runs').select('id').eq('organization_id', org).in('id', [stableCommentRunId(org, key), stableCommentRunId(org, `${key}:public`)]).eq('run_status', 'needs_approval').limit(1).maybeSingle();
  if (waiting.error) throw Error('Não foi possível conferir a resposta preparada.');
  return { message, row, draftRun: (waiting.data as { id: string } | null)?.id ?? null };
}
type Who = { client: SupabaseClient; company: ClientCompany; userId: string };
export async function replyMetaComment({ client, company, userId }: Who, network: MetaCommentNetwork, id: unknown, value: unknown, requestId: unknown) {
  const { row, draftRun } = await one(client, company.id, network, id), text = row.private && typeof value === 'string' && value.trim() ? value.trim() : cleanReply(value);
  if (draftRun) { await reviewClientSocialApproval({ client, company, userId, runId: draftRun, action: 'approve', responseText: text }); return; }
  if (!row.can_reply) throw Error('A rede não permite responder este comentário.');
  if (row.state === 'uncertain') throw Error('Uma resposta já pode ter saído. Confira na rede antes.');
  // The answer to what was promised may go after the first one.
  const promised = row.state === 'answered' && await isPromised(client, company.id, network, row.comment_id);
  if (!promised && !['open', 'failed', 'skipped'].includes(row.state)) throw Error('Este comentário já está sendo respondido ou já foi respondido.');
  const ctx = await loadInboxContext(client, company.id);
  const commentToken = commentTokenFor(ctx, { org: company.id, network, asset: inboxAsset(ctx, network), post: row.post_id, comment: row.comment_id, authorId: '', author: row.author_name, timestamp: row.published_at });
  const sent = await sendInboxReply({ client, company, userId, requestId: typeof requestId === 'string' ? requestId : crypto.randomUUID(), text, commentToken });
  if (sent.status !== 'sent') throw Error(sent.status === 'failed' ? `O ${network === 'instagram' ? 'Instagram' : 'Facebook'} recusou a resposta. Confira se o comentário ainda existe.` : 'A rede não confirmou o envio. Confira na publicação antes de repetir.');
  if (promised) await closePromise(client, company.id, network, row.comment_id, userId);
}
export async function setMetaCommentAside({ client, company, userId }: Who, network: MetaCommentNetwork, id: unknown, aside: boolean) {
  const { message, draftRun } = await one(client, company.id, network, id);
  if (aside && draftRun) await reviewClientSocialApproval({ client, company, userId, runId: draftRun, action: 'reject' });
  const saved = await client.from('conversation_messages').update({ payload: { ...message.payload, comment_aside: aside } }).eq('organization_id', company.id).eq('id', message.id);
  if (saved.error) throw Error('Não foi possível salvar.');
}
export async function suggestMetaReply({ client, company }: Pick<Who, 'client' | 'company'>, network: MetaCommentNetwork, id: unknown, agentId: string | null, instruction: string) {
  const { row } = await one(client, company.id, network, id), agents = await commentAgents(client, company.id), agent = agents.find(a => a.id === agentId) ?? agents[0];
  if (!agent) throw Error('Ative um agente para escrever a sugestão.');
  const answer = await writeCommentReply({ client, org: company.id, agentId: agent.id, network, instruction, forced: true, comment: { id: row.comment_id, author: row.author_name, text: row.text_content, post: row.post_title } });
  return answer.answer ? answer.text.slice(0, commentReplyLimit) : '';
}
/** The published posts the owner can pick for a rule, without asking the network. */
export async function pickablePosts(client: SupabaseClient, org: string, network: MetaCommentNetwork) {
  const found = await client.from('social_remote_posts').select('external_id,title,caption,posted_at,media').eq('organization_id', org).eq('network', network).is('removed_at', null).order('posted_at', { ascending: false }).limit(60);
  if (found.error) throw Error('Não foi possível listar as publicações.');
  return (found.data as { external_id: string; title: string; caption: string; posted_at: string; media: { type?: string; url?: string | null; thumbnail?: string | null }[] }[]).map(p => ({ id: p.external_id, title: (p.title || p.caption || 'Publicação sem texto').split('\n')[0].slice(0, 120), at: p.posted_at, thumb: p.media?.[0]?.thumbnail ?? (p.media?.[0]?.type === 'image' ? p.media[0].url ?? null : null) }));
}
