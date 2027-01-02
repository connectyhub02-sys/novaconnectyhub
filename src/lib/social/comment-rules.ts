import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadAgentChannelAvailability } from '@/lib/agents/channel-availability-server';
import type { AgentChannelAvailability } from '@/lib/agents/channel-availability';
import { normalizeAgentChannelConfig } from '@/lib/agents/multichannel';
import { commentAutomationChannel, isNetworkRule, maxCommentRules, normalizeSocialAutomations, type CommentAutomation } from '@/lib/meta/comment-automations';
import { commentAgents, companyAgents } from './comment-agent';
import { checkCommentPrompt, commentPromptKey, isPromptLinkRule, promptLinkRule, readCommentPrompt, type CommentPromptConfig } from './comment-prompt';
import { commentNetworkNames, metaCommentNetworks, type CommentMode, type CommentNetworkView, type CommentRule, type MetaCommentNetwork } from './comments-model';

/** Rules of Instagram and Facebook comments. They live inside each agent, where the sender reads them again before every message. */
const channelsOf = { instagram: 'instagram_comments', facebook: 'facebook_comments' } as const, privateOf = { instagram: 'instagram_direct', facebook: 'facebook_messenger' } as const;
type Agent = Awaited<ReturnType<typeof companyAgents>>[number];
const automationsOf = (agent: Agent) => { try { return normalizeSocialAutomations(agent.metadata?.social_automations); } catch { return normalizeSocialAutomations({}); } };

export function assertRuleReady(rule: CommentAutomation, availability: AgentChannelAvailability, agent: Pick<Agent, 'metadata'>) {
  const name = commentNetworkNames[rule.platform], comments = availability[channelsOf[rule.platform]];
  if (!comments.available) throw Error(comments.reason);
  if (comments.dispatchReady === false) throw Error(`Autorize as respostas no ${name} em Redes sociais, Comentários.`);
  if (rule.action !== 'private_message') return;
  const direct = privateOf[rule.platform];
  if (!availability[direct].available) throw Error(availability[direct].reason);
  if (rule.continueWithAgent && !normalizeAgentChannelConfig(agent.metadata?.multichannel_config).channels[direct].enabled) throw Error(`Para continuar a conversa, ligue o ${rule.platform === 'instagram' ? 'Instagram Direct' : 'Messenger'} neste agente, em Agentes.`);
}
/** Writes only when nobody changed the agent in the meantime; a change made at the same time is read again, never lost. */
async function change(client: SupabaseClient, org: string, agentId: string, edit: (rules: CommentAutomation[]) => CommentAutomation[]) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const agent = (await companyAgents(client, org)).find(a => a.id === agentId);
    if (!agent) throw Error('Escolha um agente desta empresa.');
    const current = normalizeSocialAutomations(agent.metadata?.social_automations), rules = edit(current.rules);
    if (rules.length > maxCommentRules) throw Error(`Este agente já tem ${maxCommentRules} automações. Exclua as que não usa mais.`);
    const channels = normalizeAgentChannelConfig(agent.metadata?.multichannel_config);
    for (const channel of Object.values(channelsOf)) channels.channels[channel].enabled = rules.some(r => r.enabled && commentAutomationChannel(r) === channel);
    const saved = await client.from('agent_registry').update({ metadata: { ...agent.metadata, social_automations: { ...current, rules }, multichannel_config: channels } }).eq('id', agent.id).eq('updated_at', agent.updated_at).select('id').maybeSingle();
    if (saved.error) throw Error('Não foi possível salvar.');
    if (saved.data) return;
  }
  throw Error('O agente foi alterado em outra tela. Tente de novo.');
}

export async function commentRules(client: SupabaseClient, org: string) {
  const [agents, availability] = await Promise.all([companyAgents(client, org).then(l => l.filter(a => a.status !== 'archived')), loadAgentChannelAvailability(client, org)]);
  const all: CommentRule[] = agents.flatMap(a => automationsOf(a).rules.map(rule => ({ ...rule, agentId: a.id })));
  const networks = metaCommentNetworks.map((network): CommentNetworkView => {
    const rule = all.find(r => r.platform === network && r.enabled && isNetworkRule(r)) ?? all.find(r => r.platform === network && isNetworkRule(r)), state = availability[channelsOf[network]];
    return { network, status: state.available ? 'ready' : 'connect', account: null, mode: !rule?.enabled ? 'off' : rule.requireApproval ? 'approve' : 'auto', agentId: rule?.agentId ?? null, instruction: rule?.text ?? '', checkedAt: null, error: null, sentToday: 0, dailyLimit: null,
      ...(state.available ? {} : { reason: state.reason }), canSend: state.dispatchReady !== false, privateReady: availability[privateOf[network]].available };
  });
  return { networks, rules: all.filter(r => !isNetworkRule(r) && !isPromptLinkRule(r)), links: all.filter(isPromptLinkRule) };
}

/** Keeps the private link in step with the prompt and with who answers each network. Something missing for the Direct only removes it. */
async function followPrompt(client: SupabaseClient, org: string) {
  const [agents, availability] = await Promise.all([companyAgents(client, org), loadAgentChannelAvailability(client, org)]);
  for (const agent of agents) {
    const rules = automationsOf(agent).rules, wanted = metaCommentNetworks.flatMap(n => { const rule = linkRuleOf(agent, n); if (!rule) return []; try { assertRuleReady(rule, availability, agent); return [rule]; } catch { return []; } });
    if (JSON.stringify(rules.filter(isPromptLinkRule)) !== JSON.stringify(normalizeSocialAutomations({ rules: wanted }).rules)) await change(client, org, agent.id, all => [...all.filter(r => !isPromptLinkRule(r)), ...wanted]);
  }
}
const linkRuleOf = (agent: Agent, network: MetaCommentNetwork, config = readCommentPrompt(agent.metadata)) => agent.status === 'archived' ? null
  : promptLinkRule(config, network, automationsOf(agent).rules.find(r => r.platform === network && r.enabled && isNetworkRule(r)), normalizeAgentChannelConfig(agent.metadata?.multichannel_config).channels[privateOf[network]].enabled);

export async function saveCommentPrompt(client: SupabaseClient, org: string, agentId: unknown, value: unknown): Promise<CommentPromptConfig> {
  const config = checkCommentPrompt(value), availability = await loadAgentChannelAvailability(client, org);
  for (const n of metaCommentNetworks) if (config.networks[n].link === 'direct' && !availability[privateOf[n]].available) throw Error(`Para mandar o link no ${n === 'instagram' ? 'Direct' : 'Messenger'}: ${availability[privateOf[n]].reason}`);
  for (let attempt = 0; ; attempt++) {
    const agent = (await companyAgents(client, org)).find(a => a.id === agentId && a.status !== 'archived');
    if (!agent) throw Error('Escolha um agente desta empresa.');
    for (const n of metaCommentNetworks) { const rule = linkRuleOf(agent, n, config); if (rule) assertRuleReady(rule, availability, agent); }
    const saved = await client.from('agent_registry').update({ metadata: { ...agent.metadata, [commentPromptKey]: config } }).eq('id', agent.id).eq('updated_at', agent.updated_at).select('id').maybeSingle();
    if (saved.error) throw Error('Não foi possível salvar.');
    if (saved.data) break;
    if (attempt === 2) throw Error('O agente foi alterado em outra tela. Tente de novo.');
  }
  await followPrompt(client, org);
  return config;
}

/** The normal answer of the whole network: one agent, one rule. */
export async function saveNetworkMode(client: SupabaseClient, org: string, network: MetaCommentNetwork, input: { mode?: unknown; agentId?: unknown; instruction?: unknown; consent?: unknown }) {
  const mode = input.mode as CommentMode, text = typeof input.instruction === 'string' ? input.instruction.trim() : '', agentId = typeof input.agentId === 'string' ? input.agentId : '';
  if (!['off', 'approve', 'auto'].includes(mode)) throw Error('Escolha como o agente responde.');
  if (text.length > 1000) throw Error('A orientação pode ter até 1.000 caracteres.');
  if (mode === 'auto' && input.consent !== true) throw Error('Autorize o agente a responder em seu nome.');
  const mine = (r: CommentAutomation) => r.platform === network && isNetworkRule(r), agents = await companyAgents(client, org);
  if (mode !== 'off') {
    const agent = (await commentAgents(client, org)).find(a => a.id === agentId);
    if (!agent) throw Error('Escolha um agente ativo desta empresa.');
    const rule = normalizeSocialAutomations({ rules: [{ id: `rede-${network}`, name: `Resposta automática do ${commentNetworkNames[network]}`, enabled: true, platform: network, trigger: 'any_comment', action: 'public_ai', text, requireApproval: mode === 'approve' }] }).rules[0];
    assertRuleReady(rule, await loadAgentChannelAvailability(client, org), agent);
    await change(client, org, agentId, rules => [...rules.filter(r => !mine(r) && r.id !== rule.id), rule]);
  }
  // Off keeps the chosen agent and the guidance; choosing another agent leaves nothing behind in the previous one.
  for (const a of agents) if ((mode === 'off' || a.id !== agentId) && automationsOf(a).rules.some(mine)) await change(client, org, a.id, rules => mode === 'off' ? rules.map(r => mine(r) ? { ...r, enabled: false } : r) : rules.filter(r => !mine(r)));
  await followPrompt(client, org);
}

export async function saveCommentRule(client: SupabaseClient, org: string, agentId: unknown, value: unknown) {
  const [rule] = normalizeSocialAutomations({ rules: [value] }).rules, agents = await companyAgents(client, org), agent = agents.find(a => a.id === agentId);
  if (!agent) throw Error('Escolha um agente desta empresa.');
  if (isPromptLinkRule(rule)) throw Error('Este envio é mudado em Prompt e links.');
  if (isNetworkRule(rule)) throw Error('Para responder todos os comentários da rede, use Resposta automática.');
  if (rule.enabled) {
    if (!(await commentAgents(client, org)).some(a => a.id === agent.id)) throw Error('Este agente está pausado. Escolha outro.');
    assertRuleReady(rule, await loadAgentChannelAvailability(client, org), agent);
  }
  await change(client, org, agent.id, rules => rules.some(r => r.id === rule.id) ? rules.map(r => r.id === rule.id ? rule : r) : [...rules, rule]);
  for (const a of agents) if (a.id !== agent.id && automationsOf(a).rules.some(r => r.id === rule.id)) await change(client, org, a.id, rules => rules.filter(r => r.id !== rule.id));
}
export async function deleteCommentRule(client: SupabaseClient, org: string, id: unknown) {
  for (const a of await companyAgents(client, org)) if (automationsOf(a).rules.some(r => r.id === id && !isNetworkRule(r) && !isPromptLinkRule(r))) await change(client, org, a.id, rules => rules.filter(r => r.id !== id));
}
