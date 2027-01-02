import 'server-only';
import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { commentAgents, writeCommentReply } from './comment-agent';
import { closePromise, isPromised, keepPromise, talkWay } from './comment-care';
import { CommentNetworkError, readNetworkComments, sendCommentReply, youtubeOpensLinks } from './comment-networks';
import { agentMayAnswer, cleanReply, commentDailyLimit, commentNetworks, commentPlatformLimit, commentReadMinutes, type CommentMode, type CommentNetwork, type CommentNetworkView, type CommentRow, type CommentsOverview, type CommentState } from './comments-model';
import { missingSocialCommentScopes, socialProviderLabels } from './policy';
import { hideTikTokComment, likeTikTokComment } from '@/lib/tiktok-social/comments';
import { missingTikTokCommentScopes, tiktokSocialToken } from '@/lib/tiktok-social/connection';
import { postsWithCommentsOff } from './post-comments';
import { socialCommentsEnabled } from './provider-availability';
import { socialToken } from './publishers';

/** Comments of YouTube, Threads and TikTok: read here, answered by a person or, with the owner's authorization, by the agent. */
type Settings = { organization_id: string; network: CommentNetwork; connection_id: string | null; tiktok_connection_id: string | null; account_id: string; mode: CommentMode; agent_id: string | null; instruction: string;
  answer_since: string | null; completed_at: string | null; failures: number; error: string | null };
type Stored = Omit<CommentRow, 'network'> & { network: CommentNetwork; account_id: string };
type Grant = { token: string; accountId: string; connectionId: string };
const DAY = 86400000, STUCK = 10 * 60000, perRound = 5;
const columns = 'network,comment_id,account_id,post_id,post_title,parent_id,author_name,text_content,permalink,can_reply,published_at,state,reply_text,reply_by,replied_at,note,liked,hidden';
const message = (e: unknown) => (e instanceof Error ? e.message : 'Operação indisponível.').slice(0, 280);
const stamp = () => new Date().toISOString();

async function grantFor(client: SupabaseClient, org: string, network: CommentNetwork): Promise<Grant> {
  if (!socialCommentsEnabled(network, org)) throw Error(`Os comentários do ${socialProviderLabels[network]} ainda aguardam a aprovação da rede.`);
  const auth = network === 'tiktok' ? await tiktokSocialToken(client, org) : await socialToken(client, org, network);
  if ((network === 'tiktok' ? missingTikTokCommentScopes(auth.scopes) : missingSocialCommentScopes(network, auth.scopes)).length) throw new CommentNetworkError(`Reconecte o ${socialProviderLabels[network]} em Contas conectadas e autorize os comentários.`, 'permission');
  return auth;
}
/** TikTok has its own connection, separate from the one that publishes. */
const linkOf = (network: CommentNetwork, id: string): { connection_id: string | null; tiktok_connection_id: string | null } => network === 'tiktok' ? { connection_id: null, tiktok_connection_id: id } : { connection_id: id, tiktok_connection_id: null };
async function settingsOf(client: SupabaseClient, org: string, network: CommentNetwork) {
  const found = await client.from('social_comment_settings').select('*').eq('organization_id', org).eq('network', network).maybeSingle();
  if (found.error) throw Error('Não foi possível consultar a configuração dos comentários.');
  return found.data as Settings | null;
}
/** Another channel was connected: what was authorized for the previous one does not go to the new one. */
async function settingsFor(client: SupabaseClient, org: string, network: CommentNetwork, grant: Grant): Promise<Settings> {
  const kept = await settingsOf(client, org, network);
  if (kept && kept.account_id === grant.accountId && (kept.connection_id ?? kept.tiktok_connection_id) === grant.connectionId) return kept;
  if (kept) {
    const cleared = await client.from('social_comments').delete().eq('organization_id', org).eq('network', network);
    if (cleared.error) throw Error('Não foi possível trocar a conta dos comentários.');
  }
  const fresh = { organization_id: org, network, ...linkOf(network, grant.connectionId), account_id: grant.accountId, mode: 'off', answer_since: null, consent_at: null, consent_by: null, completed_at: null, failures: 0, error: null, updated_at: stamp() };
  const saved = await client.from('social_comment_settings').upsert(fresh, { onConflict: 'organization_id,network' });
  if (saved.error) throw Error('Não foi possível preparar os comentários.');
  return (await settingsOf(client, org, network))!;
}

/** Reads what is new. Never answers anything. */
export async function syncComments(client: SupabaseClient, org: string, network: CommentNetwork) {
  const grant = await grantFor(client, org, network), settings = await settingsFor(client, org, network, grant), now = Date.now();
  // An hour of overlap: a comment held for review appears later with its original time.
  const since = settings.completed_at ? Date.parse(settings.completed_at) - 3600000 : now - 30 * DAY;
  const read = await readNetworkComments(network, grant.token, grant.accountId, since), byId = new Map(read.map(c => [c.id, c])), ids = [...byId.keys()];
  const known = new Map<string, Stored>();
  for (let i = 0; i < ids.length; i += 200) {
    const found = await client.from('social_comments').select(columns).eq('organization_id', org).eq('network', network).in('comment_id', ids.slice(i, i + 200));
    if (found.error) throw Error('Não foi possível consultar os comentários guardados.');
    for (const row of found.data as unknown as Stored[]) known.set(row.comment_id, row);
  }
  const fresh = ids.filter(id => !known.has(id)).map(id => byId.get(id)!);
  for (let i = 0; i < fresh.length; i += 200) {
    const saved = await client.from('social_comments').upsert(fresh.slice(i, i + 200).map(c => ({
      organization_id: org, network, comment_id: c.id, ...linkOf(network, grant.connectionId), liked: c.liked === true, account_id: grant.accountId, post_id: c.postId, post_title: c.postTitle, parent_id: c.parentId, author_name: c.author, text_content: c.text,
      permalink: c.permalink, can_reply: c.canReply, published_at: c.publishedAt, state: c.ownerReply ? 'answered' : 'open', reply_text: c.ownerReply?.text ?? null, reply_id: c.ownerReply?.id ?? null, reply_by: c.ownerReply ? 'network' : null, replied_at: c.ownerReply?.at ?? null,
    })), { onConflict: 'organization_id,network,comment_id', ignoreDuplicates: true });
    if (saved.error) throw Error('Não foi possível guardar os comentários.');
  }
  for (const [id, row] of known) {
    const c = byId.get(id)!, mine = () => client.from('social_comments');
    if (c.text !== row.text_content || c.canReply !== row.can_reply || c.postTitle !== row.post_title || (c.liked !== undefined && c.liked !== row.liked)) await mine().update({ ...(c.liked === undefined ? {} : { liked: c.liked }), text_content: c.text, can_reply: c.canReply, post_title: c.postTitle, updated_at: stamp() }).eq('organization_id', org).eq('network', network).eq('comment_id', id);
    // Answered outside the panel, or an answer the network had not confirmed.
    if (c.ownerReply && ['open', 'draft', 'failed', 'skipped', 'uncertain'].includes(row.state)) await mine().update({ state: 'answered', reply_text: c.ownerReply.text, reply_id: c.ownerReply.id, ...(row.state === 'uncertain' ? {} : { reply_by: 'network' }), replied_at: c.ownerReply.at, note: null, updated_at: stamp() })
      .eq('organization_id', org).eq('network', network).eq('comment_id', id).eq('state', row.state);
  }
  for (let i = 0; i < ids.length; i += 200) await client.from('social_comments').update({ seen_at: stamp() }).eq('organization_id', org).eq('network', network).in('comment_id', ids.slice(i, i + 200));
  const done = await client.from('social_comment_settings').update({ completed_at: new Date(now).toISOString(), failures: 0, error: null, next_at: new Date(now + commentReadMinutes * 60000).toISOString() }).eq('organization_id', org).eq('network', network);
  if (done.error) throw Error('Não foi possível concluir a leitura.');
  return { read: read.length, fresh: fresh.length, grant, settings };
}

async function sentToday(client: SupabaseClient, network: CommentNetwork, org?: string) {
  const query = client.from('social_comments').select('comment_id', { count: 'exact', head: true }).in('reply_by', ['agent', 'person']).eq('network', network).gte('replied_at', new Date(Date.now() - DAY).toISOString());
  const found = await (org ? query.eq('organization_id', org) : query);
  if (found.error) throw Error('Não foi possível conferir o limite de respostas.');
  return found.count ?? 0;
}
/** Takes the comment from the states it may be in. Two clicks, or a click and the agent, never send twice. */
async function take(client: SupabaseClient, org: string, network: CommentNetwork, id: string, from: CommentState[], to: CommentState) {
  const taken = await client.from('social_comments').update({ state: to, updated_at: stamp() }).eq('organization_id', org).eq('network', network).eq('comment_id', id).in('state', from).select(columns).maybeSingle();
  if (taken.error) throw Error('Não foi possível separar o comentário.');
  return taken.data as unknown as Stored | null;
}
const put = async (client: SupabaseClient, org: string, network: CommentNetwork, id: string, from: CommentState, values: Record<string, unknown>) => {
  const saved = await client.from('social_comments').update({ ...values, updated_at: stamp() }).eq('organization_id', org).eq('network', network).eq('comment_id', id).eq('state', from);
  if (saved.error) throw Error('Não foi possível guardar a resposta.');
};
async function deliver(client: SupabaseClient, org: string, comment: Stored, from: CommentState[], reply: string, by: 'agent' | 'person', back: CommentState) {
  const { network, comment_id: id } = comment, grant = await grantFor(client, org, network);
  if (grant.accountId !== comment.account_id) throw Error('A conta conectada mudou. Atualize os comentários.');
  if (await sentToday(client, network, org) >= commentDailyLimit[network]) throw new CommentNetworkError(`Limite de ${commentDailyLimit[network]} respostas por dia no ${socialProviderLabels[network]} atingido.`, 'retry');
  if (await sentToday(client, network) >= commentPlatformLimit[network]) throw new CommentNetworkError(`O ${socialProviderLabels[network]} atingiu o limite de respostas de hoje. Tente amanhã.`, 'retry');
  if (!await take(client, org, network, id, from, 'sending')) throw Error('Este comentário já está sendo respondido ou já foi respondido.');
  let replyId: string;
  try { replyId = await sendCommentReply(network, grant.token, grant.accountId, { id, parentId: comment.parent_id, postId: comment.post_id }, reply); }
  catch (error) {
    const kind = error instanceof CommentNetworkError ? error.kind : 'uncertain';
    // Nothing left: the text waits where it was. Uncertain: only a person decides what to do.
    await put(client, org, network, id, 'sending', { state: kind === 'uncertain' ? 'uncertain' : kind === 'refused' ? 'failed' : back, reply_text: reply, note: message(error), ...(kind === 'uncertain' ? { reply_by: by, replied_at: stamp() } : {}) });
    throw error;
  }
  await put(client, org, network, id, 'sending', { state: 'answered', reply_text: reply, reply_id: replyId, reply_by: by, replied_at: stamp(), note: null });
}

const opensLinks = async (client: SupabaseClient, org: string, network: CommentNetwork, post: string) => network !== 'youtube' || youtubeOpensLinks((await grantFor(client, org, network)).token, post);
async function answerNew(client: SupabaseClient, org: string, network: CommentNetwork) {
  const settings = await settingsOf(client, org, network);
  if (!settings || settings.mode === 'off' || !settings.agent_id || !settings.answer_since) return { answered: 0, drafts: 0 };
  let answered = 0, drafts = 0;
  const found = await client.from('social_comments').select(columns).eq('organization_id', org).eq('network', network).eq('account_id', settings.account_id).eq('state', 'open').gte('published_at', settings.answer_since).order('published_at').limit(100);
  if (found.error) throw Error('Não foi possível consultar os comentários novos.');
  const off = await postsWithCommentsOff(client, org, network);
  for (const comment of (found.data as unknown as Stored[]).filter(c => !off.has(c.post_id) && agentMayAnswer(c, settings.answer_since)).slice(0, perRound)) {
    const id = comment.comment_id;
    if (settings.mode === 'auto' && (await sentToday(client, network, org) >= commentDailyLimit[network] || await sentToday(client, network) >= commentPlatformLimit[network])) break;
    if (!await take(client, org, network, id, ['open'], 'writing')) continue;
    let answer;
    try { answer = await writeCommentReply({ client, org, agentId: settings.agent_id, network, instruction: settings.instruction, comment: { id, author: comment.author_name, text: comment.text_content, post: comment.post_title }, canLink: () => opensLinks(client, org, network, comment.post_id), talk: () => talkWay(client, org, settings.agent_id!, network, false) }); }
    catch (error) { await put(client, org, network, id, 'writing', { state: 'open', note: message(error) }); throw error; }
    if (answer.answer && answer.pending) await keepPromise(client, { org, network, agentId: settings.agent_id, comment: { id, author: comment.author_name, text: comment.text_content }, promise: answer.pending, via: answer.via ?? null });
    if (!answer.answer) { await put(client, org, network, id, 'writing', { state: 'skipped', note: answer.reason }); continue; }
    const link = answer.strange === true;
    await put(client, org, network, id, 'writing', { state: 'draft', reply_text: answer.text, reply_by: null, note: link && settings.mode === 'auto' ? 'A resposta tem um link que não é o seu: confira antes de enviar.' : null });
    // The owner may have turned it off while the text was being written.
    if (settings.mode !== 'auto' || link || (await settingsOf(client, org, network))?.mode !== 'auto') { drafts++; continue; }
    try { await deliver(client, org, comment, ['draft'], answer.text, 'agent', 'draft'); answered++; }
    catch (error) { if (!(error instanceof CommentNetworkError) || error.kind !== 'refused') throw error; }
  }
  return { answered, drafts };
}

export async function runDueComments(client: SupabaseClient) {
  const old = (ms: number) => new Date(Date.now() - ms).toISOString();
  // The networks ask that their data does not stay for more than 30 days without being read again.
  const cleaned = await client.from('social_comments').delete().lt('seen_at', old(29 * DAY));
  if (cleaned.error) throw Error('Não foi possível limpar os comentários antigos.');
  await client.from('social_comments').update({ state: 'open' }).eq('state', 'writing').lt('updated_at', old(STUCK));
  await client.from('social_comments').update({ state: 'uncertain', note: 'O envio foi interrompido. Confira na rede se a resposta saiu.' }).eq('state', 'sending').lt('updated_at', old(STUCK));
  const lease = randomUUID(), claimed = await client.rpc('claim_social_comments', { p_limit: 10, p_lease: lease });
  if (claimed.error) throw Error('Não foi possível iniciar a leitura dos comentários.');
  const results = await Promise.all((claimed.data as Settings[]).map(async s => {
    const save = (values: Record<string, unknown>) => client.from('social_comment_settings').update({ ...values, lease_id: null, lease_until: null }).eq('organization_id', s.organization_id).eq('network', s.network).eq('lease_id', lease);
    try {
      await assertOrganicPublishingAccess(client, s.organization_id);
      await syncComments(client, s.organization_id, s.network);
      const result = await answerNew(client, s.organization_id, s.network); await save({}); return { ...result, failed: 0 };
    } catch (error) {
      const failures = s.failures + 1;
      await save({ failures, error: message(error), next_at: new Date(Date.now() + Math.min(DAY, commentReadMinutes * 60000 * 2 ** Math.min(failures - 1, 7))).toISOString() });
      return { answered: 0, drafts: 0, failed: 1 };
    }
  }));
  return { accounts: results.length, answered: results.reduce((n, r) => n + r.answered, 0), drafts: results.reduce((n, r) => n + r.drafts, 0), failed: results.reduce((n, r) => n + r.failed, 0) };
}

export async function commentsOverview(client: SupabaseClient, org: string, canManage: boolean): Promise<Omit<CommentsOverview, 'rules' | 'off' | 'problems'>> {
  const on = commentNetworks.filter(n => socialCommentsEnabled(n, org));
  const [agents, links, settings, tiktok, ...lists] = await Promise.all([commentAgents(client, org),
    client.from('social_connections').select('provider,status,scopes,accounts,selected_account_id').eq('organization_id', org),
    client.from('social_comment_settings').select('*').eq('organization_id', org),
    on.includes('tiktok') ? client.from('tiktok_social_connections').select('status,scopes,account_id,account_name').eq('organization_id', org).maybeSingle() : null,
    ...on.map(n => client.from('social_comments').select(columns).eq('organization_id', org).eq('network', n).order('published_at', { ascending: false }).limit(200))]);
  if (links.error || settings.error || tiktok?.error || lists.some(l => l.error)) throw Error('Não foi possível abrir os comentários.');
  type Link = { provider: string; status: string; scopes: string[]; accounts: { id: string; name: string }[]; selected_account_id: string | null };
  const own = tiktok?.data as { status: string; scopes: string[]; account_id: string | null; account_name: string | null } | null | undefined;
  const linked: Link[] = [...(links.data as Link[]).filter(l => l.provider !== 'tiktok'), ...(own?.account_id ? [{ provider: 'tiktok', status: own.status, scopes: own.scopes, accounts: [{ id: own.account_id, name: own.account_name ?? 'TikTok' }], selected_account_id: own.account_id }] : [])];
  const networks = await Promise.all(on.map(async (network): Promise<CommentNetworkView> => {
    const link = linked.find(l => l.provider === network);
    const kept = (settings.data as Settings[]).find(s => s.network === network), mine = kept && kept.account_id === link?.selected_account_id ? kept : null;
    const status = !link || !['connected', 'checking'].includes(link.status) || !link.selected_account_id ? 'connect' : (network === 'tiktok' ? missingTikTokCommentScopes(link.scopes) : missingSocialCommentScopes(network, link.scopes)).length ? 'authorize' : 'ready';
    return { network, status, account: link?.accounts.find(a => a.id === link.selected_account_id)?.name ?? null, mode: mine?.mode ?? 'off', agentId: mine?.agent_id ?? null, instruction: mine?.instruction ?? '',
      checkedAt: mine?.completed_at ?? null, error: mine?.error ?? null, sentToday: await sentToday(client, network, org), dailyLimit: commentDailyLimit[network] };
  }));
  const ready = new Set(networks.filter(n => n.status === 'ready').map(n => n.network));
  const comments = lists.flatMap(l => l.data as unknown as Stored[]).filter(c => ready.has(c.network) && (settings.data as Settings[]).some(s => s.network === c.network && s.account_id === c.account_id))
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)).map(({ account_id: _account, ...c }) => { void _account; return c; });
  return { networks, agents: agents.map(a => ({ id: a.id, name: a.persona_name || a.name })), comments, canManage };
}

export async function saveCommentSettings(client: SupabaseClient, org: string, user: string, network: CommentNetwork, input: { mode?: unknown; agentId?: unknown; instruction?: unknown; consent?: unknown }) {
  const mode = input.mode as CommentMode, instruction = typeof input.instruction === 'string' ? input.instruction.trim() : '';
  if (!['off', 'approve', 'auto'].includes(mode)) throw Error('Escolha como o agente responde.');
  if (instruction.length > 1000) throw Error('A orientação pode ter até 1.000 caracteres.');
  const agentId = typeof input.agentId === 'string' ? input.agentId : '';
  if (mode !== 'off' && !(await commentAgents(client, org)).some(a => a.id === agentId)) throw Error('Escolha um agente ativo desta empresa.');
  if (mode === 'auto' && input.consent !== true) throw Error('Autorize o agente a responder em seu nome.');
  if (mode === 'off') {
    // Turning off never depends on the network.
    const saved = await client.from('social_comment_settings').update({ mode, instruction, consent_at: null, consent_by: null, answer_since: null, updated_at: stamp() }).eq('organization_id', org).eq('network', network);
    if (saved.error) throw Error('Não foi possível salvar.');
    return;
  }
  const before = await settingsFor(client, org, network, await grantFor(client, org, network)), now = stamp();
  const saved = await client.from('social_comment_settings').update({ mode, agent_id: agentId, instruction, answer_since: before.mode === 'off' || !before.answer_since ? now : before.answer_since,
    consent_at: mode === 'auto' ? now : null, consent_by: mode === 'auto' ? user : null, next_at: now, failures: 0, error: null, updated_at: now }).eq('organization_id', org).eq('network', network);
  if (saved.error) throw Error('Não foi possível salvar.');
}
async function one(client: SupabaseClient, org: string, network: CommentNetwork, id: unknown) {
  const found = typeof id === 'string' ? await client.from('social_comments').select(columns).eq('organization_id', org).eq('network', network).eq('comment_id', id).maybeSingle() : null;
  if (!found || found.error || !found.data) throw Error('Comentário não encontrado. Atualize a lista.');
  return found.data as unknown as Stored;
}
/** A person asks the agent for a text. It is only shown. */
export async function suggestReply(client: SupabaseClient, org: string, network: CommentNetwork, id: unknown, agentId: unknown) {
  const comment = await one(client, org, network, id), settings = await settingsOf(client, org, network), agents = await commentAgents(client, org);
  const agent = [agentId, settings?.agent_id].find(a => agents.some(x => x.id === a)) as string | undefined ?? agents[0]?.id;
  if (!agent) throw Error('Ative um agente para escrever a sugestão.');
  const answer = await writeCommentReply({ client, org, agentId: agent, network, instruction: settings?.instruction ?? '', forced: true, comment: { id: comment.comment_id, author: comment.author_name, text: comment.text_content, post: comment.post_title }, canLink: () => opensLinks(client, org, network, comment.post_id) });
  return answer.answer ? answer.text : '';
}
export async function replyAsPerson(client: SupabaseClient, org: string, network: CommentNetwork, id: unknown, value: unknown, user: string) {
  const reply = cleanReply(value), comment = await one(client, org, network, id), promised = comment.state === 'answered' && await isPromised(client, org, network, comment.comment_id);
  if (!comment.can_reply) throw Error('A rede não permite responder este comentário.');
  // An unconfirmed answer may already be there: it is checked on the network, never sent again from here.
  if (comment.state === 'uncertain') throw Error('Uma resposta já pode ter saído. Confira na rede antes.');
  await deliver(client, org, comment, promised ? ['answered'] : ['open', 'draft', 'skipped', 'failed'], reply, 'person', promised ? 'answered' : 'draft');
  if (promised) await closePromise(client, org, network, comment.comment_id, user);
}
export async function setCommentAside(client: SupabaseClient, org: string, network: CommentNetwork, id: unknown, aside: boolean) {
  const comment = await one(client, org, network, id);
  const moved = await take(client, org, network, comment.comment_id, aside ? ['open', 'draft', 'failed', 'uncertain'] : ['skipped'], aside ? 'skipped' : 'open');
  if (!moved) throw Error('Este comentário mudou. Atualize a lista.');
}
/** Likes or hides on TikTok itself. A hidden comment leaves the list of those waiting; showing it again brings it back. */
export async function markTikTokComment(client: SupabaseClient, org: string, id: unknown, action: 'like' | 'unlike' | 'hide' | 'show') {
  const comment = await one(client, org, 'tiktok', id), { token, accountId } = await grantFor(client, org, 'tiktok'), on = action === 'like' || action === 'hide', about = action === 'like' || action === 'unlike';
  if (accountId !== comment.account_id) throw Error('A conta conectada mudou. Atualize os comentários.');
  if (['writing', 'sending'].includes(comment.state)) throw Error('Este comentário está sendo respondido. Tente de novo em instantes.');
  await (about ? likeTikTokComment(token, comment.comment_id, on) : hideTikTokComment(token, comment.post_id, comment.comment_id, on));
  const saved = await client.from('social_comments').update({ ...(about ? { liked: on } : { hidden: on }), updated_at: stamp() }).eq('organization_id', org).eq('network', 'tiktok').eq('comment_id', comment.comment_id);
  if (saved.error) throw Error('O TikTok aceitou, mas o painel não guardou. Atualize a lista.');
  if (!about) await take(client, org, 'tiktok', comment.comment_id, on ? ['open', 'draft', 'failed'] : ['skipped'], on ? 'skipped' : 'open');
}
