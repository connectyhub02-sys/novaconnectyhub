import { targets, type Target } from './publishing-policy';
import { validSocialId, type SocialRemotePost } from './insights-model';

export type ContentReference = { network: Target; id: string; accountId: string };
export type ConfirmedContentGroup = { id: string; members: ContentReference[] };
export const contentReferenceKey = (p: ContentReference) => `${p.network}:${p.accountId}:${p.id}`;
export function parseContentReferences(value: unknown): ContentReference[] {
  if (!Array.isArray(value) || value.length < 2 || value.length > 4) throw Error('Selecione de duas a quatro publicações, uma por rede.');
  const members = value.map(p => {
    if (!p || !targets.includes(p.network) || typeof p.id !== 'string' || !validSocialId(p.network, p.id)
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
