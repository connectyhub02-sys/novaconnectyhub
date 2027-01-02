import { NextResponse, type NextRequest } from 'next/server';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { socialAccess } from '@/lib/social/access';
import { commentsOverview, markTikTokComment, replyAsPerson, saveCommentSettings, setCommentAside, suggestReply, syncComments } from '@/lib/social/comments';
import { commentAgents } from '@/lib/social/comment-agent';
import { closePromise, promisesOf } from '@/lib/social/comment-care';
import { commentRules, deleteCommentRule, saveCommentRule, saveNetworkMode } from '@/lib/social/comment-rules';
import { isCommentNetwork, isMetaCommentNetwork, type CommentsOverview } from '@/lib/social/comments-model';
import { metaCommentRows, pickablePosts, replyMetaComment, setMetaCommentAside, suggestMetaReply } from '@/lib/social/meta-comments';
import { postCommentsView, setPostComments } from '@/lib/social/post-comments';
import { boundedBytes } from '@/lib/social/media';
import { socialFailure } from '@/lib/social/oauth';

const fresh = { headers: { 'Cache-Control': 'private, no-store' } };
type Access = Awaited<ReturnType<typeof socialAccess>>;
/** Every network together. */
async function overview({ client, organizationId: org, canManage }: Access): Promise<CommentsOverview> {
  const [read, rules, delivered, posts, promises] = await Promise.all([commentsOverview(client, org, canManage), commentRules(client, org), metaCommentRows(client, org), postCommentsView(client, org), promisesOf(client, org)]);
  return { ...read, networks: [...rules.networks, ...read.networks], comments: [...delivered, ...read.comments].map(c => ({ ...c, promise: promises.get(`${c.network}:${c.comment_id}`) ?? null })).sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)), rules: rules.rules, off: posts.off, problems: posts.problems };
}
/** Comments kept from Instagram, Facebook, YouTube, Threads and TikTok. Opening it asks nothing to the networks. */
export async function GET(request: NextRequest) {
  try {
    const query = request.nextUrl.searchParams, shell = query.get('shell');
    if (shell !== 'admin' && shell !== 'client') throw Error('Painel inválido.');
    const a = await socialAccess(shell, query.get('companyId'));
    await assertOrganicPublishingAccess(a.client, a.organizationId);
    // When publishing: only who can answer.
    if (query.get('view') === 'agents') return NextResponse.json({ agents: (await commentAgents(a.client, a.organizationId)).map(x => ({ id: x.id, name: x.persona_name || x.name })) }, fresh);
    const posts = query.get('posts');
    if (posts) { if (!isMetaCommentNetwork(posts)) throw Error('Rede inválida.'); return NextResponse.json({ posts: await pickablePosts(a.client, a.organizationId, posts) }, fresh); }
    return NextResponse.json(await overview(a), fresh);
  } catch (error) { return socialFailure(error); }
}
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Origem não autorizada.' }, { status: 403 });
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: 'social-comments', maxPayloadBytes: 8000, rateLimit: { limit: 30, windowMs: 60000 } });
  if (!guard.ok) return NextResponse.json({ error: guard.message }, { status: guard.status });
  try {
    if (!request.body) throw Error('Informe a ação.');
    const body = JSON.parse((await boundedBytes(request.body, 8000)).toString());
    if (body.shell !== 'admin' && body.shell !== 'client') throw Error('Painel inválido.');
    if (!isCommentNetwork(body.network) && !isMetaCommentNetwork(body.network)) throw Error('Rede inválida.');
    const a = await socialAccess(body.shell, body.companyId, true, body.network), org = a.organizationId, network = body.network;
    await assertOrganicPublishingAccess(a.client, org);
    if (body.action === 'post-off' || body.action === 'post-on') { await setPostComments(a.client, org, network, body.postId, body.title, body.action === 'post-off'); return NextResponse.json(await overview(a), fresh); }
    if (body.action === 'promise-done') { await closePromise(a.client, org, network, body.id, a.workspace.user.id); return NextResponse.json(await overview(a), fresh); }
    if (isMetaCommentNetwork(network)) {
      const who = { client: a.client, company: a.company, userId: a.workspace.user.id };
      if (body.action === 'suggest') { const mine = (await commentRules(a.client, org)).networks.find(n => n.network === network); return NextResponse.json({ text: await suggestMetaReply(who, network, body.id, mine?.agentId ?? null, mine?.instruction ?? '') }, fresh); }
      if (body.action === 'settings') await saveNetworkMode(a.client, org, network, body);
      else if (body.action === 'rule') await saveCommentRule(a.client, org, body.agentId, body.rule);
      else if (body.action === 'rule-delete') await deleteCommentRule(a.client, org, body.id);
      else if (body.action === 'reply') await replyMetaComment(who, network, body.id, body.text, body.requestId);
      else if (body.action === 'skip' || body.action === 'reopen') await setMetaCommentAside(who, network, body.id, body.action === 'skip');
      else throw Error('Ação inválida.');
      return NextResponse.json(await overview(a), fresh);
    }
    if (body.action === 'suggest') return NextResponse.json({ text: await suggestReply(a.client, org, network, body.id, body.agentId) }, fresh);
    if (body.action === 'sync') await syncComments(a.client, org, network);
    else if (body.action === 'settings') await saveCommentSettings(a.client, org, a.workspace.user.id, network, { mode: body.mode, agentId: body.agentId, instruction: body.instruction, consent: body.consent });
    else if (body.action === 'reply') await replyAsPerson(a.client, org, network, body.id, body.text, a.workspace.user.id);
    else if (body.action === 'skip') await setCommentAside(a.client, org, network, body.id, true);
    else if (network === 'tiktok' && ['like', 'unlike', 'hide', 'show'].includes(body.action)) await markTikTokComment(a.client, org, body.id, body.action);
    else if (body.action === 'reopen') await setCommentAside(a.client, org, network, body.id, false);
    else throw Error('Ação inválida.');
    return NextResponse.json(await overview(a), fresh);
  } catch (error) { return socialFailure(error); }
}
