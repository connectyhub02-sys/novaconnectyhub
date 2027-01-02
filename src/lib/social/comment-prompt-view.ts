import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { buildSalesCatalogStoreUrl } from '@/lib/sales-catalog/public-urls';
import { loadPublicStorefrontOrganization } from '@/lib/sales-catalog/public-storefront-loader';
import { getPublicAppUrl } from '@/lib/tracking/tracked-links';
import { normalizeAgentChannelConfig } from '@/lib/agents/multichannel';
import { readAgentResponsibleHumans } from '@/lib/agents/responsible-human';
import { commentAgents, companyAgents, writeCommentReply } from './comment-agent';
import { agentWhatsapp, talkWay } from './comment-care';
import { commentLinkTag } from './comment-links';
import { afterPrivateNote, checkCommentPrompt, normalizeCommentPrompt, readCommentPrompt, type CommentPromptConfig } from './comment-prompt';
import { commentRules } from './comment-rules';
import { socialCommentsEnabled } from './provider-availability';
import { allCommentNetworks, commentNetworkNames, isMetaCommentNetwork, type AnyCommentNetwork, type CommentMode } from './comments-model';

export type CommentPromptView = {
  agents: { id: string; name: string; on: boolean }[]; agentId: string | null; config: CommentPromptConfig; saved: boolean; canManage: boolean;
  /** mode: how this agent answers each network now. directReason: why the link cannot go to the private inbox. */
  networks: { network: AnyCommentNetwork; mode: CommentMode; directReason: string | null; clicks: number }[];
  links: { label: string; url: string }[];
  /** Where the agent can call people to, and who is told what it promised. */
  care: { direct: Partial<Record<AnyCommentNetwork, boolean>>; whatsapp: string | null; responsible: string[] };
};
type Kept = { network: string; mode: CommentMode; agent_id: string | null; instruction: string };

export async function commentPromptView(client: SupabaseClient, org: string, slug: string | null, canManage: boolean, internal: boolean, wanted?: string | null): Promise<CommentPromptView> {
  const [all, rules, kept, clicks, store, phones] = await Promise.all([companyAgents(client, org), commentRules(client, org),
    client.from('social_comment_settings').select('network,mode,agent_id,instruction').eq('organization_id', org),
    client.from('intelligence_memory').select('metadata').eq('organization_id', org).eq('memory_type', 'comment_automation_link').contains('tags', [commentLinkTag]).limit(200),
    slug ? loadPublicStorefrontOrganization(slug).catch(() => null) : null,
    client.from('whatsapp_instances').select('phone_number').eq('organization_id', org).eq('status', 'connected').not('phone_number', 'is', null).limit(1)]);
  if (kept.error || clicks.error) throw Error('Não foi possível abrir o prompt dos comentários.');
  const on = new Set((await commentAgents(client, org)).map(a => a.id)), list = all.filter(a => a.status !== 'archived'), settings = kept.data as Kept[];
  const answers = (n: AnyCommentNetwork) => isMetaCommentNetwork(n) ? rules.networks.find(x => x.network === n) : settings.map(s => ({ ...s, agentId: s.agent_id })).find(s => s.network === n);
  const agent = list.find(a => a.id === wanted) ?? list.find(a => allCommentNetworks.some(n => answers(n)?.agentId === a.id && answers(n)?.mode !== 'off')) ?? list.find(a => on.has(a.id)) ?? list[0] ?? null;
  const saved = agent ? readCommentPrompt(agent.metadata) : null;
  // What was already written in the old field of each network stays in the new one.
  const before = normalizeCommentPrompt({ networks: Object.fromEntries(allCommentNetworks.map(n => [n, { note: answers(n)?.agentId === agent?.id ? answers(n)?.instruction : '' }])) });
  const counted = (clicks.data as { metadata: { network?: string; agent_id?: string; automation_id?: string; click_count?: number } | null }[]).map(c => c.metadata ?? {}).filter(m => m.agent_id === agent?.id && /^(prompt|link)-/.test(m.automation_id ?? ''));
  const ready = (n: 'instagram' | 'facebook') => Boolean(rules.networks.find(x => x.network === n)?.privateReady) && channelOn(agent?.metadata, n);
  const whatsapp = agent ? await agentWhatsapp(client, org, agent.id) : null;
  const phone = String(phones.data?.[0]?.phone_number ?? '').replace(/\D/g, '');
  return {
    agents: list.map(a => ({ id: a.id, name: a.persona_name || a.name, on: on.has(a.id) })), agentId: agent?.id ?? null, config: saved ?? before, saved: Boolean(saved), canManage,
    // TikTok appears where its comments are already released.
    networks: allCommentNetworks.filter(n => n !== 'tiktok' || socialCommentsEnabled(n, org)).map(n => { const mine = answers(n), meta = isMetaCommentNetwork(n) ? rules.networks.find(x => x.network === n) : null;
      return { network: n, mode: mine?.agentId === agent?.id ? mine?.mode ?? 'off' : 'off', clicks: counted.filter(m => m.network === n).reduce((t, m) => t + (Number(m.click_count) || 0), 0),
        directReason: !meta ? null : meta.privateReady ? null : `Conecte o ${n === 'instagram' ? 'Instagram Direct' : 'Messenger'} em Contas conectadas para mandar o link no privado.` }; }),
    care: { direct: { instagram: ready('instagram'), facebook: ready('facebook') }, whatsapp, responsible: readAgentResponsibleHumans(agent?.metadata).filter(p => p.notifyOperational).map(p => `${p.name || 'Responsável'}, final ${p.phone.slice(-4)}`) },
    links: [...(internal ? [{ label: 'Conhecer', url: getPublicAppUrl() }] : []), ...(slug && store && 'storefrontAvailable' in store && store.storefrontAvailable ? [{ label: 'Ver catálogo', url: buildSalesCatalogStoreUrl(slug) }] : []),
      ...(phone.length >= 10 ? [{ label: 'Chamar no WhatsApp', url: `https://wa.me/${phone}` }] : [])],
  };
}

const channelOn = (metadata: unknown, network: 'instagram' | 'facebook') => normalizeAgentChannelConfig((metadata as { multichannel_config?: unknown } | null)?.multichannel_config).channels[network === 'instagram' ? 'instagram_direct' : 'facebook_messenger'].enabled;

/** Writes an answer with the text on the screen. Nothing is published or kept. */
export async function tryCommentPrompt(client: SupabaseClient, org: string, input: { agentId?: unknown; network: AnyCommentNetwork; comment?: unknown; config?: unknown }) {
  const comment = typeof input.comment === 'string' ? input.comment.trim().slice(0, 1000) : '', agentId = typeof input.agentId === 'string' ? input.agentId : '', config = checkCommentPrompt(input.config);
  if (!comment) throw Error('Escreva um comentário de exemplo.');
  const agent = (await commentAgents(client, org)).find(a => a.id === agentId);
  if (!agent) throw Error(`Ligue este agente em Agentes para testar a resposta no ${commentNetworkNames[input.network]}.`);
  const talk = () => talkWay(client, org, agentId, input.network, isMetaCommentNetwork(input.network) && channelOn(agent.metadata, input.network));
  const question = { client, org, agentId, network: input.network, instruction: '', draft: config, comment: { id: 'teste', author: 'Pessoa', text: comment, post: '' } };
  let answer = await writeCommentReply({ ...question, talk });
  if (!answer.answer) return { answer: false as const, reason: answer.reason };
  const direct = answer.interested && config.networks[input.network].link === 'direct' && isMetaCommentNetwork(input.network) ? { text: config.directText, label: config.link.label, url: config.link.url } : null;
  // As on the network: after the private message goes out, the public answer is written knowing it.
  if (direct) { answer = await writeCommentReply({ ...question, forced: true, extra: afterPrivateNote }); if (!answer.answer) return { answer: false as const, reason: answer.reason }; }
  return { answer: true as const, text: answer.text, strange: answer.strange === true, direct: direct ?? (answer.message ? { text: answer.message, label: '', url: '' } : null), pending: answer.pending ?? null };
}
