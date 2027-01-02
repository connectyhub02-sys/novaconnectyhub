import type { CommentAutomation } from '@/lib/meta/comment-automations';

export const commentNetworks = ['youtube', 'threads', 'tiktok'] as const;
export type CommentNetwork = typeof commentNetworks[number];
/** Instagram and Facebook deliver each comment by themselves; YouTube, Threads and TikTok are read every few minutes. */
export const metaCommentNetworks = ['instagram', 'facebook'] as const;
export type MetaCommentNetwork = typeof metaCommentNetworks[number];
export const allCommentNetworks = [...metaCommentNetworks, ...commentNetworks] as const;
export type AnyCommentNetwork = typeof allCommentNetworks[number];
export const isMetaCommentNetwork = (v: unknown): v is MetaCommentNetwork => metaCommentNetworks.some(n => n === v);
export const commentNetworkNames: Record<AnyCommentNetwork, string> = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', threads: 'Threads', tiktok: 'TikTok' };
export const isCommentNetwork = (v: unknown): v is CommentNetwork => commentNetworks.some(n => n === v);
export type CommentMode = 'off' | 'approve' | 'auto';
export type CommentState = 'open' | 'writing' | 'draft' | 'sending' | 'answered' | 'skipped' | 'failed' | 'uncertain';

/** A comment as the network tells it. ownerReply: what the account itself already answered there. */
export type NetworkComment = {
  id: string; postId: string; postTitle: string; parentId: string | null; author: string; text: string;
  permalink: string | null; canReply: boolean; publishedAt: string; ownerReply: { id: string; text: string; at: string } | null; /** TikTok: the account already liked it. */ liked?: boolean;
};
/** What the agent promised and is still to be delivered. */
export type CommentPromise = { text: string; via: 'direct' | 'whatsapp' | null; notice: string; at: string };
export type CommentRow = {
  network: AnyCommentNetwork; comment_id: string; post_id: string; post_title: string; parent_id: string | null; author_name: string; text_content: string;
  permalink: string | null; can_reply: boolean; published_at: string; state: CommentState; reply_text: string | null; reply_by: string | null; replied_at: string | null; note: string | null;
  /** What went to the person's private inbox because of this comment. private: reply_text itself goes there. */
  direct_text?: string | null; private?: boolean; promise?: CommentPromise | null; /** Only where the network lets the panel like and hide. */ liked?: boolean; hidden?: boolean;
};
export type CommentNetworkView = {
  network: AnyCommentNetwork; status: 'ready' | 'connect' | 'authorize'; account: string | null;
  mode: CommentMode; agentId: string | null; instruction: string; checkedAt: string | null; error: string | null; sentToday: number; dailyLimit: number | null;
  /** Instagram and Facebook: why the network is not ready, and whether the owner already authorized sending. */
  reason?: string; canSend?: boolean; privateReady?: boolean;
};
export type CommentRule = CommentAutomation & { agentId: string };
export type CommentsOff = { network: AnyCommentNetwork; postId: string; title: string };
export type CommentsOverview = { networks: CommentNetworkView[]; agents: { id: string; name: string }[]; comments: CommentRow[]; canManage: boolean;
  rules: CommentRule[]; off: CommentsOff[]; /** Choices made when publishing that could not be applied. */ problems: string[] };

/** Every network: short public answers. Threads refuses more than 500 characters. */
export const commentReplyLimit = 500;
/** Each YouTube answer costs 50 of the 10,000 daily units that every customer of the app shares. TikTok treats many answers in a row as spam. */
export const commentDailyLimit: Record<CommentNetwork, number> = { youtube: 30, threads: 100, tiktok: 50 };
export const commentPlatformLimit: Record<CommentNetwork, number> = { youtube: 100, threads: Infinity, tiktok: Infinity };
export const commentReadMinutes = 15;
/** The agent never answers alone something older than this, even after a long failure. */
export const commentFreshMs = 3 * 86400000;

export function cleanReply(value: unknown) {
  const text = typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : '';
  if (!text) throw Error('Escreva a resposta.');
  if (text.length > commentReplyLimit) throw Error(`A resposta pode ter até ${commentReplyLimit} caracteres.`);
  return text;
}
/** Only what was said to the publication itself, after the agent was turned on. Conversations between people are left alone. */
export const agentMayAnswer = (c: { state: string; parent_id: string | null; can_reply: boolean; published_at: string; text_content: string }, since: string | null, now = Date.now()) =>
  c.state === 'open' && !c.parent_id && c.can_reply && Boolean(c.text_content.trim()) && Boolean(since) && Date.parse(c.published_at) >= Date.parse(since!) && Date.parse(c.published_at) > now - commentFreshMs;
