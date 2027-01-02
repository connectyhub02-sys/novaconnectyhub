import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import * as responsible from '@/lib/agents/responsible-human';
import { normalizeAgentChannelConfig } from '@/lib/agents/multichannel';
import { assertMetaAutomaticSendAllowed } from '@/lib/meta/social-auto-send-guard';
import * as prompt from '@/lib/social/comment-prompt';
import * as model from '@/lib/social/comments-model';
import { pgliteClient } from './helpers/pglite-client';
import { serverModuleHarness } from './helpers/server-module-harness';

const org = '11111111-1111-4111-8111-111111111111', agent = '33333333-3333-4333-8333-333333333333', other = '55555555-5555-4555-8555-555555555555', user = '44444444-4444-4444-8444-444444444444';
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create table organizations(id uuid primary key);
    create table whatsapp_instances(id text,organization_id uuid,status text,phone_number text,metadata jsonb);create table agent_registry(id uuid,name text,persona_name text,metadata jsonb);
    create table social_comments(organization_id uuid,network text,comment_id text,state text);`);
  await db.exec(readFileSync('supabase/migrations/0396_social_comment_promises.sql', 'utf8'));
}, 60000);
afterAll(() => db.close());
const people = (phone: string) => ({ responsible_humans: [{ id: 'm', name: 'Magno', phone, notifyOperational: true }] });
beforeEach(async () => {
  await db.exec(`delete from organizations;delete from whatsapp_instances;delete from agent_registry;delete from social_comments;insert into organizations values('${org}');
    insert into whatsapp_instances values('outro','${org}','connected','5547911110000','{"agent_id":"${other}"}'),('meu','${org}','connected','5547988887777','{"agent_id":"${agent}"}');
    insert into social_comments values('${org}','youtube','c1','answered'),('${org}','youtube','c2','answered'),('${org}','youtube','c3','draft')`);
  await db.query('insert into agent_registry values($1,$2,$3,$4)', [agent, 'Bia', null, JSON.stringify(people('5547999990000'))]);
});
function setup(status = 'sent') {
  const tell = vi.fn(async (_i: { data: { text: string; notificationNumbers: string; whatsappInstanceId: string } }) => { void _i; return { status }; }), client = pgliteClient(db) as never;
  const api = serverModuleHarness<typeof import('@/lib/social/comment-care')>('src/lib/social/comment-care.ts', { '@/lib/agents/responsible-human': responsible, '@/lib/agents/channel-availability-server': { loadAgentChannelAvailability: async () => ({ instagram_direct: { available: true }, facebook_messenger: { available: false } }) }, '@/lib/tracking/tracked-links': { getPublicAppUrl: () => 'https://app' }, '@/lib/whatsapp/handoff-notifications': { processWhatsappHandoffNotification: tell }, '@/lib/meta/social-scope': { isInternalSocialCompany: async () => false }, './comments-model': model });
  const keep = (id: string, promise = 'Confirmar a entrega em Manaus') => api.keepPromise(client, { org, network: 'youtube', agentId: agent, comment: { id, author: 'Ana', text: 'Entrega em Manaus?' }, promise, via: null });
  return { api, client, tell, keep };
}
const rows = async () => (await db.query<Record<string, unknown>>('select comment_id,status,notice,reminded_at from social_comment_promises order by comment_id')).rows;

describe('o que o agente prometeu', () => {
  it('avisa uma vez só, junta os comentários e espera a resposta sair', async () => {
    const s = setup(); await s.keep('c1'); await s.keep('c1', 'repetida'); await s.keep('c2', 'Ver o pedido'); await s.keep('c3');
    expect(await s.api.sendPromiseNotices(s.client)).toEqual({ sent: 1 }); expect(await s.api.sendPromiseNotices(s.client)).toEqual({ sent: 0 });
    const { text, notificationNumbers, whatsappInstanceId } = s.tell.mock.calls[0][0].data;
    expect(text).toContain('em 2 comentários'); expect(text).toContain('Confirmar a entrega em Manaus'); expect(text).toContain('Ver o pedido'); expect(text).not.toContain('repetida'); expect(text).toContain('https://app/dashboard/redes-sociais/comentarios');
    expect(notificationNumbers).toBe('5547999990000'); expect(whatsappInstanceId).toBe('meu');
    expect((await rows()).map(r => r.notice)).toEqual(['sent', 'sent', 'pending']);
  });
  it('lembra uma vez depois de um dia, só do que continua aberto', async () => {
    const s = setup(); await s.keep('c1'); await s.keep('c2'); await s.api.sendPromiseNotices(s.client); await s.api.closePromise(s.client, org, 'youtube', 'c2', user);
    await db.exec("update social_comment_promises set notified_at=now()-interval '25 hours'");
    expect(await s.api.sendPromiseNotices(s.client)).toEqual({ sent: 1 }); expect(await s.api.sendPromiseNotices(s.client)).toEqual({ sent: 0 });
    expect(s.tell.mock.calls[1][0].data.text).toMatch(/Ainda falta cumprir\*/);
  });
  it('sem responsável, com o aviso desligado ou com falha, fica na tela e não insiste', async () => {
    for (const [metadata, status, notice] of [[{}, 'sent', 'none'], [{ ...people('5547999990000'), comment_prompt_config: { prompt: 'a', care: { warn: false } } }, 'sent', 'none'], [people('5547999990000'), 'failed', 'failed']] as const) {
      await db.query('update agent_registry set metadata=$1', [JSON.stringify(metadata)]); await db.exec('delete from social_comment_promises');
      const s = setup(status); await s.keep('c1'); await s.api.sendPromiseNotices(s.client); await s.api.sendPromiseNotices(s.client);
      expect((await rows())[0]).toMatchObject({ notice, status: 'open' }); expect((await s.api.promisesOf(s.client, org)).get('youtube:c1')).toMatchObject({ notice }); expect(s.tell.mock.calls.length).toBeLessThan(2);
    }
  });
  it('passa o número do próprio agente, nunca o de outro', async () => {
    const s = setup(); expect(await s.api.agentWhatsapp(s.client, org, agent)).toBe('(47) 98888-7777');
    expect(await s.api.talkWay(s.client, org, agent, 'instagram', true)).toEqual({ kind: 'direct' }); for (const [n, d] of [['instagram', false], ['facebook', true], ['youtube', false]] as const) expect(await s.api.talkWay(s.client, org, agent, n, d)).toMatchObject({ kind: 'whatsapp' });
    await db.exec("delete from whatsapp_instances where id='meu'"); expect(await s.api.agentWhatsapp(s.client, org, agent)).toBeNull();
  });
  it('no direct, avisa na hora com o que foi combinado', async () => {
    const s = setup(), metadata = { channel: 'instagram_direct', externalUsername: 'ana', textContentPreview: 'Quero falar com alguém', conversationId: 'conversa' };
    expect(await s.api.warnAboutDirect(s.client, { org, agentId: agent, metadata, pending: 'Ligar o caso da Ana' })).toBe('sent');
    expect(s.tell.mock.calls[0][0].data).toMatchObject({ conversationId: 'conversa', notificationNumbers: '5547999990000' }); expect(s.tell.mock.calls[0][0].data.text).toMatch(/Instagram Direct, ana: "Quero falar com alguém"[\s\S]*Ligar o caso da Ana/);
  });
  it('o navegador não lê nem escreve', async () => {
    for (const role of ['anon', 'authenticated']) { await db.exec(`set role ${role}`); await expect(db.query('select * from social_comment_promises')).rejects.toThrow(/permission/); await db.exec('reset role'); }
  });
});

describe('chamar no direct', () => {
  const metadata = (direct = true, care = {}, approval = false) => { const channels = normalizeAgentChannelConfig({}); channels.channels.instagram_comments.enabled = true; channels.channels.instagram_direct.enabled = direct;
    return { multichannel_config: channels, comment_prompt_config: { prompt: 'a', care }, social_automations: { rules: [{ id: 'rede-instagram', name: 'Rede', enabled: true, platform: 'instagram', trigger: 'any_comment', action: 'public_ai', text: '', requireApproval: approval }] } }; };
  it('só existe com a rede ligada, o direct ligado e o dono de acordo', () => {
    expect(prompt.careRule(metadata(), 'instagram')).toMatchObject({ id: 'conversa-instagram', action: 'private_message', continueWithAgent: true, requireApproval: false });
    expect(prompt.careRule(metadata(true, {}, true), 'instagram')).toMatchObject({ requireApproval: true });
    for (const m of [metadata(false), metadata(true, { talk: false }), {}]) expect(prompt.careRule(m, 'instagram')).toBeNull();
    expect(prompt.careRule(metadata(), 'facebook')).toBeNull();
  });
  it('a trava de envio aceita enquanto vale e barra se o dono desligar antes de sair', async () => {
    const ask = (now: object, part?: string) => { const data: Record<string, unknown> = { agent_registry: { status: 'active', requires_human_approval: false, metadata: now }, conversations: { lead_id: null, metadata: {}, channel: 'instagram_comments' } };
      const client = { from: (t: string) => { const q: Record<string, unknown> = { maybeSingle: async () => ({ data: data[t] ?? null, error: null }) }; for (const k of ['select', 'eq', 'limit', 'order']) q[k] = () => q; return q; } };
      return assertMetaAutomaticSendAllowed({ client: client as never, organizationId: org, agentId: agent, conversationId: 'c', channel: 'instagram_comments', automation: prompt.careRule(metadata(), 'instagram'), automationPart: part } as never); };
    await expect(ask(metadata())).resolves.toBeTruthy(); await expect(ask(metadata(), 'public')).resolves.toBeTruthy();
    await expect(ask(metadata(true, { talk: false }))).rejects.toThrow(/alterada/); await expect(ask(metadata(false))).rejects.toThrow(/alterada/);
  });
});
