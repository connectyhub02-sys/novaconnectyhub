import { type Target } from './publishing-policy';
import { validSocialId, type SocialRemotePost } from './insights-model';
import type { ContentPost, ContentDelivery } from './content-view';

const groupableNetworks: readonly Target[] = ['facebook', 'instagram', 'youtube', 'tiktok','threads','x','linkedin'];

export type ContentReference = { network: Target; id: string; accountId: string };
export type ConfirmedContentGroup = { id: string; members: ContentReference[] };
export const contentReferenceKey = (p: ContentReference) => `${p.network}:${p.accountId}:${p.id}`;
/** Keep existing members when a user selects a group after selecting new posts. */
export function extendGroupSelection<T extends ContentReference>(members: T[], selected: T[]): T[] {
  const merged = [...members];
  for (const post of selected) {
    if (merged.some(p => contentReferenceKey(p) === contentReferenceKey(post))) continue;
    if (merged.some(p => p.network === post.network)) throw Error('A seleção contém outra publicação de uma rede que já está neste grupo. Remova essa seleção antes de adicionar ao grupo.');
    merged.push(post);
  }
  return merged;
}
export function parseContentReferences(value: unknown): ContentReference[] {
  if (!Array.isArray(value) || value.length < 2) throw Error('Selecione de duas a sete publicações, uma por rede.');
  return parseContentOrigin(value);
}
/** The published posts a new publication reuses: one is enough. */
export function parseContentOrigin(value: unknown): ContentReference[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 7) throw Error('Selecione de duas a sete publicações, uma por rede.');
  const members = value.map(p => {
    if (!p || !groupableNetworks.includes(p.network) || typeof p.id !== 'string' || !validSocialId(p.network, p.id)
      || typeof p.accountId !== 'string' || !p.accountId || p.accountId.length > 200) throw Error('Publicação inválida. Atualize a lista.');
    return { network: p.network as Target, id: p.id, accountId: p.accountId };
  });
  if (new Set(members.map(p => p.network)).size !== members.length) throw Error('Escolha somente uma publicação de cada rede.');
  return members;
}
/** The numbers a Facebook link carries: the same Reel has one for the video and another for the post. */
export const facebookNumbers = (permalink: string | null | undefined) => [...(permalink ?? '').matchAll(/(?:\/|[?&]v=)(\d+)(?=[/?#&]|$)/g)].map(m => m[1]);
/** Video number -> number of the post in the list, only from links the Page itself returned. */
export function facebookAliases(posts: Pick<SocialRemotePost, 'network' | 'id' | 'accountId' | 'permalink'>[]) {
  const aliases = new Map<string, string>();
  for (const p of posts) if (p.network === 'facebook' && p.accountId && p.id.includes('_'))
    for (const n of facebookNumbers(p.permalink)) if (n !== p.accountId) aliases.set(`${p.accountId}:${n}`, p.id);
  return aliases;
}
export const listedId = (aliases: Map<string, string>, network: string, accountId: string | null | undefined, id: string) =>
  network === 'facebook' && accountId ? aliases.get(`${accountId}:${id}`) ?? id : id;

/** Never infer identity from captions or dates. With partial, a saved group stays one row even while a member was not read. */
export function confirmedRemoteGroups(posts: SocialRemotePost[], groups: ConfirmedContentGroup[], partial = false) {
  const byKey = new Map(posts.filter(p => p.accountId).map(p => [contentReferenceKey(p as ContentReference), p]));
  const consumed = new Set<string>();
  const result: { groupId?: string; posts: SocialRemotePost[]; missing?: ContentReference[] }[] = [];
  for (const group of groups) {
    const keys = group.members.map(contentReferenceKey);
    if (keys.length < 2 || keys.some(k => consumed.has(k))) continue;
    const here = keys.filter(k => byKey.has(k)), missing = group.members.filter(m => !byKey.has(contentReferenceKey(m)));
    if (!here.length || (missing.length && !partial)) continue;
    here.forEach(k => consumed.add(k));
    result.push({ groupId: group.id, posts: here.map(k => byKey.get(k)!), ...(missing.length ? { missing } : {}) });
  }
  for (const post of posts) if (!post.accountId || !consumed.has(contentReferenceKey(post as ContentReference))) result.push({ posts: [post] });
  return result;
}

/** A confirmed historical group may contain receipts created in ConnectyHub too.
 * Keep those receipts even if a provider cannot currently list its videos (TikTok
 * video.list, for example). No caption/date inference and no mutation of posts.
 * A multi-destination post keeps its own identity; never hide its other deliveries.
 */
export function groupedPublicationHistory(remote: SocialRemotePost[], groups: ConfirmedContentGroup[], posts: ContentPost[], deliveries: ContentDelivery[], media: { id: string; url: string }[], options: {selectableReceipts?: boolean; expandedGroupId?: string} = {}) {
  const sent = new Map<string, ContentDelivery[]>();
  for (const d of deliveries) { const list = sent.get(d.post_id); if (list) list.push(d); else sent.set(d.post_id, [d]); }
  const projected = new Map<string, { postId: string; remote: SocialRemotePost }>();
  for (const post of posts) {
    const ds = sent.get(post.id) ?? [];
    if (post.draft.targets.length !== 1 || ds.length !== 1) continue;
    const d = ds[0];
    if (d.status !== 'published' || !d.provider_id || d.api_data_deleted_at || d.target !== post.draft.targets[0]) continue;
    const member = groups.flatMap(g => g.members).find(m => m.network === d.target && m.id === d.provider_id && m.accountId === d.account_id);
    if (!member && !options.selectableReceipts) continue;
    if (!d.account_id || !validSocialId(d.target,d.provider_id)) continue;
    const reference = member ?? {network:d.target,id:d.provider_id,accountId:d.account_id};
    const url = media.find(m => m.id === (post.draft.mediaIds?.[d.target] ?? post.draft.mediaId))?.url;
    projected.set(contentReferenceKey(reference), { postId: post.id, remote: {
      ...reference, caption: post.draft.captions[d.target] ?? post.draft.caption,
      title: post.draft.title, timestamp: post.scheduled_for ?? post.created_at,
      permalink: d.result_url, media: post.legacy ? post.legacy.media.map(m => ({ type: m.type, url: m.url, thumbnail: null })) : url ? [{ type: 'video', url, thumbnail: null }] : [], commentsCount: null,
    } });
  }
  const combined = confirmedRemoteGroups([...remote, ...[...projected.values()].map(p => p.remote)], groups.filter(g=>g.id!==options.expandedGroupId), options.selectableReceipts);
  const hiddenPostIds = new Set<string>();
  for (const group of combined) if (group.groupId || options.selectableReceipts) for (const p of group.posts) {
    const local = projected.get(contentReferenceKey(p as ContentReference));
    if (local) hiddenPostIds.add(local.postId);
  }
  return { hiddenPostIds, localPosts: new Map([...projected].map(([key,value])=>[key,value.postId])), groups: combined.filter(g => options.selectableReceipts || g.groupId || !projected.has(contentReferenceKey(g.posts[0] as ContentReference))) };
}
