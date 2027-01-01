import { normalizeSocialAutomations, type CommentAutomation } from '@/lib/meta/comment-automations';
import { allCommentNetworks, isMetaCommentNetwork, type MetaCommentNetwork } from './comments-model';

/** What happens with the comments of one publication. Without a choice it follows each network. */
export type PostCommentsAutomation = Pick<CommentAutomation, 'keywords' | 'offer' | 'text' | 'buttonTitle' | 'buttonUrl' | 'publicReply' | 'publicText' | 'continueWithAgent' | 'requireApproval'> & { agentId: string };
export type PostComments = { mode: 'off' } | ({ mode: 'automation' } & PostCommentsAutomation);
export const newPostAutomation = (agentId = ''): PostCommentsAutomation => ({ agentId, keywords: ['quero'], offer: '', text: '', buttonTitle: '', buttonUrl: '', publicReply: true, publicText: '', continueWithAgent: true, requireApproval: false });
/** Where the choice has an effect, among the places of the post. Stories have no public comments. */
export const commentPlaces = (targets: readonly string[]) => allCommentNetworks.filter(n => targets.includes(n));
export const automationPlaces = (targets: readonly string[]) => commentPlaces(targets).filter(isMetaCommentNetwork);

export function postRule(choice: PostCommentsAutomation, network: MetaCommentNetwork, id: string, name: string, postIds: string[]): CommentAutomation {
  return normalizeSocialAutomations({ rules: [{ ...choice, id, name: name.trim() || 'Publicação', enabled: true, platform: network, trigger: 'keyword', postIds, action: 'private_message' }] }).rules[0];
}
export function parsePostComments(raw: unknown, targets: readonly string[]): PostComments | undefined {
  if (raw === undefined || raw === null) return undefined;
  const b = raw as Partial<PostComments> & Record<string, unknown>;
  if (b.mode === 'off') return commentPlaces(targets).length ? { mode: 'off' } : undefined;
  if (b.mode !== 'automation') throw Error('Escolha o que acontece com os comentários.');
  const places = automationPlaces(targets);
  if (!places.length) return undefined;
  if (typeof b.agentId !== 'string' || !b.agentId) throw Error('Escolha o agente que responde os comentários desta publicação.');
  const { keywords, offer, text, buttonTitle, buttonUrl, publicReply, publicText, continueWithAgent, requireApproval } = postRule(b as unknown as PostCommentsAutomation, places[0], 'x', 'x', []);
  return { mode: 'automation', agentId: b.agentId, keywords, offer, text, buttonTitle, buttonUrl, publicReply, publicText, continueWithAgent, requireApproval };
}
/** The first thing missing, in the words of the screen. */
export function postAutomationIssue(v: PostCommentsAutomation): string | null {
  if (!v.agentId) return 'Escolha o agente dos comentários.';
  if (!v.keywords.some(k => k.trim())) return 'Escreva o que você pediu para comentarem.';
  if (!v.text.trim()) return 'Escreva a mensagem que vai no direct.';
  if (Boolean(v.buttonTitle.trim()) !== Boolean(v.buttonUrl.trim())) return 'Preencha o nome e o link do botão.';
  if (v.buttonUrl && !/^https:\/\/\S+\.\S+/.test(v.buttonUrl.trim())) return 'O link do botão começa com https://.';
  if (v.buttonUrl && v.text.length > 640) return 'Com botão, a mensagem pode ter até 640 caracteres.';
  return null;
}
