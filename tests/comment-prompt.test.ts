import { beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeAgentChannelConfig } from '@/lib/agents/multichannel';
import * as automations from '@/lib/meta/comment-automations';
import * as prompt from '@/lib/social/comment-prompt';
import * as model from '@/lib/social/comments-model';
import { serverModuleHarness } from './helpers/server-module-harness';

const org = '11111111-1111-4111-8111-111111111111', url = 'https://loja.exemplo.com/catalogo';
const config = (networks: object = {}, extra: object = {}) => prompt.normalizeCommentPrompt({ prompt: 'Responda como um pirata.', networks, link: { label: 'Ver catálogo', url }, ...extra });

describe('o que o dono escreveu', () => {
  it('confere o link antes de guardar e nunca aceita link onde ele não abre', () => {
    expect(() => prompt.checkCommentPrompt({ prompt: ' ' })).toThrow(/Escreva/); expect(() => prompt.checkCommentPrompt({ prompt: 'x'.repeat(4001) })).toThrow(/4.000/);
    expect(() => prompt.checkCommentPrompt({ prompt: 'a', networks: { facebook: { link: 'interest' } } })).toThrow(/Informe o link.*Facebook/);
    expect(() => prompt.checkCommentPrompt({ prompt: 'a', link: { url: 'http://x.com' } })).toThrow(/https/); expect(() => prompt.checkCommentPrompt({ prompt: 'a', link: { url: 'javascript:alert(1)' } })).toThrow();
    expect(prompt.checkCommentPrompt({ prompt: 'a', link: { url: 'loja.com.br' } }).link.url).toBe('https://loja.com.br/');
    expect(config({ instagram: { link: 'interest' }, youtube: { link: 'direct' } }).networks).toMatchObject({ instagram: { link: 'never' }, youtube: { link: 'never' } });
    expect(prompt.readCommentPrompt({})).toBeNull(); expect(prompt.readCommentPrompt({ comment_prompt_config: { prompt: 'a', link: { url: 'http://' } } })).toMatchObject({ prompt: 'a', link: { url: '' } });
  });
  it('só estranha o endereço que o dono não escreveu', () => {
    expect(prompt.strangeLinks('Veja em www.golpe.com', 'fale da loja.com.br')).toHaveLength(1); expect(prompt.strangeLinks('Veja em https://loja.com.br!', 'fale da loja.com.br')).toEqual([]); expect(prompt.strangeLinks('Custa R$ 3.50, tudo bem?', '')).toEqual([]);
  });
});

describe('a resposta escrita', () => {
  const agentRow = (metadata: object) => ({ id: 'bia', name: 'Bia', persona_name: null, prompt: 'PROMPT PRINCIPAL', model_id: null, status: 'active', metadata, updated_at: '1' });
  function writer(metadata: object, reply: object) {
    const said: string[] = [], saved = vi.fn(async () => 'https://app/r/1');
    const q: Record<string, unknown> = {}; for (const k of ['select', 'eq', 'is', 'contains', 'order']) q[k] = () => q; q.limit = async () => ({ data: [], error: null });
    const client = { from: (t: string) => t === 'agent_registry' ? { ...q, select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [agentRow(metadata)], error: null }) }) }) }) }) } : q };
    const api = serverModuleHarness<typeof import('@/lib/social/comment-agent')>('src/lib/social/comment-agent.ts', {
      'node:crypto': { randomUUID: () => 'u' }, '@/lib/billing/trial': { assertBillableAccess: async () => {} }, '@/lib/billing/contract-access': { assertContractAccess: async () => {} }, '@/lib/billing/gemini-metering': { meterGeminiGenerationUsage: async () => {} },
      '@/lib/client-os/formation-context': { loadFormationLines: async () => [] }, '@/lib/company-profile/server': { loadCompanyFacts: async () => ['FATOS DA EMPRESA'] }, '@/lib/gemini/credentials': { loadGeminiCredentials: async () => ({ apiKey: 'k', model: 'gemini-2.5-flash' }) },
      '@/lib/meta/social-product-compliance': { currentSocialRules: async () => [], refusalText: () => 'não', socialProductPolicy: () => ({ match: () => null, allowed: () => true }) }, '@/lib/meta/social-scope': { isInternalSocialCompany: async () => false, internalAgentMetadata: {} },
      '@/lib/whatsapp/activity-profile': { buildActivityProfileInstruction: () => [] }, '@/lib/whatsapp/agent-behavior': { normalizeWhatsappBehaviorSettings: () => ({ agentEnabled: true, textEmojis: true }) }, '@/lib/whatsapp/agent-prompt-templates': { normalizeAgentPromptBuilderConfig: () => ({}), promptBuilderMetadataKey: 'p' },
      './comments-model': model, './comment-links': { commentReplyUrl: saved },
    }, [], { fetch: async (_u: string, i: { body: string }) => { said.push(JSON.parse(i.body).systemInstruction.parts[0].text); return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer: true, reason: '', interested: true, link: true, reply: 'Arr, custa pouco!', ...reply }) }] } }] }); }, AbortSignal, encodeURIComponent });
    const ask = (network: model.AnyCommentNetwork, more: object = {}) => api.writeCommentReply({ client: client as never, org, agentId: 'bia', network, instruction: 'CAMPO ANTIGO', comment: { id: 'c', author: 'Ana', text: 'quanto custa?', post: '' }, ...more });
    return { ask, said, saved };
  }
  it('sem prompt próprio, tudo segue como antes, com a orientação antiga da rede', async () => {
    const w = writer({}, {}); expect(await w.ask('facebook')).toMatchObject({ answer: true, text: 'Arr, custa pouco!' });
    expect(w.said[0]).toMatch(/PROMPT PRINCIPAL[\s\S]*CAMPO ANTIGO/); expect(w.said[0]).toContain('Use link false');
  });
  it('usa o texto do dono, a orientação da rede certa e pode deixar o prompt principal de fora', async () => {
    const w = writer({ comment_prompt_config: config({ threads: { note: 'Seja breve no Threads' }, facebook: { note: 'Outra' } }, { useAgent: false }) }, {}); await w.ask('threads', { extra: 'DA AUTOMAÇÃO' });
    expect(w.said[0]).toMatch(/pirata[\s\S]*Seja breve no Threads[\s\S]*DA AUTOMAÇÃO/); expect(w.said[0]).toContain('FATOS DA EMPRESA'); expect(w.said[0]).not.toMatch(/PROMPT PRINCIPAL|CAMPO ANTIGO|Outra/);
  });
  it('o sistema põe o link, só com interesse e só onde ele abre', async () => {
    const meta = { comment_prompt_config: config({ facebook: { link: 'interest' }, youtube: { link: 'interest' }, instagram: { link: 'direct' } }) };
    expect(await writer(meta, {}).ask('facebook')).toMatchObject({ text: 'Arr, custa pouco!\nhttps://app/r/1', strange: false });
    expect(await writer(meta, { link: false }).ask('facebook')).toMatchObject({ text: 'Arr, custa pouco!' });
    expect(await writer(meta, {}).ask('youtube', { canLink: async () => false })).toMatchObject({ text: 'Arr, custa pouco!' }); expect(await writer(meta, {}).ask('youtube', { canLink: async () => { throw Error('rede'); } })).toMatchObject({ text: 'Arr, custa pouco!' });
    expect(await writer(meta, {}).ask('instagram')).toMatchObject({ text: 'Arr, custa pouco!', interested: true });
    expect(await writer(meta, { reply: 'Veja www.outro.com' }).ask('instagram')).toMatchObject({ strange: true });
  });
  it('chama para conversar só por onde dá, e conta o que prometeu', async () => {
    const said = { talk: true, message: 'Oi, Ana! Para qual cidade?', pending: 'Confirmar a entrega', link: false }, direct = async () => ({ kind: 'direct' as const }), whatsapp = async () => ({ kind: 'whatsapp' as const, number: '(47) 98888-7777' });
    expect(await writer({}, said).ask('instagram', { talk: direct })).toMatchObject({ text: 'Arr, custa pouco!', message: 'Oi, Ana! Para qual cidade?', via: 'direct', pending: 'Confirmar a entrega' });
    const tube = await writer({}, said).ask('youtube', { talk: whatsapp }); expect(tube).toMatchObject({ text: 'Arr, custa pouco!\nWhatsApp: (47) 98888-7777', via: 'whatsapp' }); expect(tube).not.toHaveProperty('message');
    for (const talk of [undefined, async () => null, async () => { throw Error('rede'); }]) { const r = await writer({}, said).ask('youtube', { talk }); expect(r).toMatchObject({ text: 'Arr, custa pouco!', pending: 'Confirmar a entrega' }); expect(r).not.toHaveProperty('via'); }
    expect(await writer({ comment_prompt_config: config({}, { care: { talk: false } }) }, said).ask('youtube', { talk: whatsapp })).toMatchObject({ text: 'Arr, custa pouco!' });
    expect(await writer({}, { ...said, message: 'Veja www.golpe.com' }).ask('instagram', { talk: direct })).toMatchObject({ strange: true });
  });
  it('testar usa a tela, sem guardar nada', async () => {
    const w = writer({}, {}); expect(await w.ask('facebook', { draft: config({ facebook: { link: 'interest' } }) })).toMatchObject({ text: `Arr, custa pouco!\n${url}` }); expect(w.saved).not.toHaveBeenCalled();
  });
});

describe('link no privado', () => {
  type Agent = { id: string; name: string; status: string; updated_at: string; metadata: Record<string, unknown> };
  let agents: Agent[], direct: boolean;
  const registry = { from: () => { let values = {}; const where: Record<string, unknown> = {}; const q = { update: (v: object) => { values = v; return q; }, eq: (k: string, v: unknown) => { where[k] = v; return q; }, select: () => q,
    maybeSingle: async () => { const a = agents.find(x => x.id === where.id && x.updated_at === where.updated_at); if (a) Object.assign(a, values, { updated_at: a.updated_at + 'x' }); return { data: a ? { id: a.id } : null, error: null }; } }; return q; } } as never;
  const on = { available: true, reason: '', dispatchReady: true };
  const rules = serverModuleHarness<typeof import('@/lib/social/comment-rules')>('src/lib/social/comment-rules.ts', { './comment-agent': { companyAgents: async () => structuredClone(agents), commentAgents: async () => structuredClone(agents) }, './comments-model': model, '@/lib/meta/comment-automations': automations, '@/lib/agents/multichannel': { normalizeAgentChannelConfig },
    '@/lib/agents/channel-availability-server': { loadAgentChannelAvailability: async () => ({ instagram_comments: on, facebook_comments: on, instagram_direct: direct ? on : { available: false, reason: 'Conclua a conexão.' }, facebook_messenger: on }) } });
  const ids = (id: string) => automations.normalizeSocialAutomations(agents.find(a => a.id === id)!.metadata.social_automations).rules.map(r => r.id).sort(), wanted = config({ instagram: { link: 'direct' } });
  beforeEach(() => { direct = true; agents = ['bia', 'leo'].map(id => ({ id, name: id, status: 'active', updated_at: '1', metadata: { keep: 'isto' } })); });

  it('acompanha quem responde a rede, some ao desligar e não aparece entre as automações', async () => {
    await rules.saveCommentPrompt(registry, org, 'bia', wanted); expect(ids('bia')).toEqual([]);
    await rules.saveNetworkMode(registry, org, 'instagram', { mode: 'auto', agentId: 'bia', consent: true }); expect(ids('bia')).toEqual(['link-instagram', 'rede-instagram']);
    const link = automations.normalizeSocialAutomations(agents[0].metadata.social_automations).rules.find(r => r.id === 'link-instagram')!;
    expect(link).toMatchObject({ action: 'private_message', buttonUrl: url, buttonTitle: 'Ver catálogo', publicReply: true, requireApproval: false, trigger: 'keyword' });
    expect((await rules.commentRules(registry, org)).rules).toEqual([]); expect(agents[0].metadata.keep).toBe('isto');
    await rules.saveNetworkMode(registry, org, 'instagram', { mode: 'approve', agentId: 'leo' }); expect(ids('bia')).toEqual([]); expect(ids('leo')).toEqual(['rede-instagram']);
    await rules.saveNetworkMode(registry, org, 'instagram', { mode: 'approve', agentId: 'bia' }); expect(ids('bia')).toContain('link-instagram');
    await rules.saveNetworkMode(registry, org, 'instagram', { mode: 'off' }); expect(ids('bia')).toEqual(['rede-instagram']);
  });
  it('sem o Direct conectado não guarda, e desligar o Direct depois não trava a rede', async () => {
    direct = false; await expect(rules.saveCommentPrompt(registry, org, 'bia', wanted)).rejects.toThrow(/Conclua a conexão/); expect(agents[0].metadata.comment_prompt_config).toBeUndefined();
    direct = true; await rules.saveCommentPrompt(registry, org, 'bia', wanted); direct = false;
    await rules.saveNetworkMode(registry, org, 'instagram', { mode: 'auto', agentId: 'bia', consent: true }); expect(ids('bia')).toEqual(['rede-instagram']);
  });
});

describe('YouTube', () => {
  const ask = async (duration: string, player: object = {}) => serverModuleHarness<typeof import('@/lib/social/comment-networks')>('src/lib/social/comment-networks.ts', {}, [], { fetch: async () => Response.json({ items: [{ contentDetails: { duration }, player }] }), URL, AbortSignal }).youtubeOpensLinks('t', 'v');
  it('link só em vídeo longo; na dúvida, trata como Shorts', async () => {
    expect(await ask('PT12M3S')).toBe(true); expect(await ask('PT45S', { embedWidth: '405', embedHeight: '720' })).toBe(false); expect(await ask('PT45S', { embedWidth: '1280', embedHeight: '720' })).toBe(true); expect(await ask('PT45S')).toBe(false); expect(await ask('')).toBe(false);
  });
});
