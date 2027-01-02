import 'server-only';
import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { CommentAutomation } from '@/lib/meta/comment-automations';
import { isPromptLinkRule } from './comment-prompt';
import { buildTrackedLinkUrl, createTrackedLinkSlug, getPublicAppUrl } from '@/lib/tracking/tracked-links';

export const commentLinkTag = 'comment_automation';
/** One address per automation and destination, so its clicks add up. The same input always gives the same number. */
export function commentLinkId(org: string, ruleId: string, url: string) {
  const h = createHash('sha256').update(`comment-link:${org}:${ruleId}:${url}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}
/** The address the agent puts in the comment itself. One per agent, network and destination. */
export async function commentReplyUrl(client: SupabaseClient, input: { org: string; agentId: string; network: string; label: string; url: string }) {
  const { org, agentId, network, label, url } = input;
  if (url.startsWith(`${getPublicAppUrl()}/r/`)) return url;
  const automation = `prompt-${agentId}-${network}`, id = commentLinkId(org, automation, url);
  const saved = await client.from('intelligence_memory').upsert({ id, scope: 'organization', organization_id: org, memory_type: 'comment_automation_link', title: label, content: url, importance: 0.3,
    tags: ['tracked_link_button', commentLinkTag], metadata: { label, url, slug: createTrackedLinkSlug(label), click_count: 0, source: commentLinkTag, automation_id: automation, network, agent_id: agentId } }, { onConflict: 'id', ignoreDuplicates: true });
  return saved.error ? url : buildTrackedLinkUrl(id);
}
/** The button of the private message goes through our address and arrives where the owner chose. Without it the message still leaves. */
export async function commentButtonUrl(client: SupabaseClient, input: { org: string; agentId: string; rule: CommentAutomation; leadId: string | null; conversationId: string | null }) {
  const { org, rule } = input, url = rule.buttonUrl;
  if (url.startsWith(`${getPublicAppUrl()}/r/`)) return url;
  // The link of the prompt has the same name in every agent.
  const id = commentLinkId(org, isPromptLinkRule(rule) ? `${rule.id}-${input.agentId}` : rule.id, url);
  const saved = await client.from('intelligence_memory').upsert({ id, scope: 'organization', organization_id: org, memory_type: 'comment_automation_link', title: rule.buttonTitle || rule.name, content: url, importance: 0.3,
    tags: ['tracked_link_button', commentLinkTag], metadata: { label: rule.buttonTitle, url, slug: createTrackedLinkSlug(rule.name || rule.buttonTitle), click_count: 0, source: commentLinkTag, automation_id: rule.id, network: rule.platform, agent_id: input.agentId } }, { onConflict: 'id', ignoreDuplicates: true });
  if (saved.error) return url;
  const tracked = new URL(buildTrackedLinkUrl(id));
  if (input.leadId) tracked.searchParams.set('lead_id', input.leadId);
  if (input.conversationId) tracked.searchParams.set('conversation_id', input.conversationId);
  return tracked.toString();
}
