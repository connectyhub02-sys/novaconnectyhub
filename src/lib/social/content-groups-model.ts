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
/** Never infer identity from captions, dates or a partially loaded group. */
export function confirmedRemoteGroups(posts: SocialRemotePost[], groups: ConfirmedContentGroup[]) {
  const byKey = new Map(posts.filter(p => p.accountId).map(p => [contentReferenceKey(p as ContentReference), p]));
  const consumed = new Set<string>();
  const result: { groupId?: string; posts: SocialRemotePost[] }[] = [];
  for (const group of groups) {
    const keys = group.members.map(contentReferenceKey);
    if (keys.length < 2 || keys.some(k => !byKey.has(k) || consumed.has(k))) continue;
    keys.forEach(k => consumed.add(k));
    result.push({ groupId: group.id, posts: keys.map(k => byKey.get(k)!) });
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
  const projected = new Map<string, { postId: string; remote: SocialRemotePost }>();
  for (const post of posts) {
    const ds = deliveries.filter(d => d.post_id === post.id);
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
  const combined = confirmedRemoteGroups([...remote, ...[...projected.values()].map(p => p.remote)], groups.filter(g=>g.id!==options.expandedGroupId));
  const hiddenPostIds = new Set<string>();
  for (const group of combined) if (group.groupId || options.selectableReceipts) for (const p of group.posts) {
    const local = projected.get(contentReferenceKey(p as ContentReference));
    if (local) hiddenPostIds.add(local.postId);
  }
  return { hiddenPostIds, localPosts: new Map([...projected].map(([key,value])=>[key,value.postId])), groups: combined.filter(g => options.selectableReceipts || g.groupId || !projected.has(contentReferenceKey(g.posts[0] as ContentReference))) };
}
