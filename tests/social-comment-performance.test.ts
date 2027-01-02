import { describe, expect, it } from 'vitest';
import * as model from '@/lib/social/comments-model';
import { commentsForMax, commentTotals } from '@/lib/social/comment-performance-model';
import { serverModuleHarness } from './helpers/server-module-harness';

const at = (h: number) => `2027-01-02T${String(h).padStart(2, '0')}:00:00.000Z`;
const rule = { id: 'r1', name: 'Catálogo', platform: 'instagram', enabled: true, action: 'private_message' };
const run = (v: object) => ({ id: 'x', run_status: 'completed', channel: 'instagram_comments', sent: 'sent', sent_at: at(1), kind: null, comment: null, conversation: null, recipient: null, reason: null, rule: null, follow: null, ...v });
const message = (v: object) => ({ id: 'm', conversation_id: 'c', direction: 'inbound', message_type: 'comment', provider_message_id: 'instagram_comments:1', occurred_at: at(0), manual: null, delivery: null, comment: null, item: null, ...v });
const tables: Record<string, unknown[]> = {
  agent_runs: [
    run({ kind: 'private_comment_reply', comment: '1', recipient: 'ana', rule }), run({ kind: 'public_comment_reply', comment: '1', rule }),
    run({ kind: 'private_comment_reply', comment: '2', recipient: 'bia', rule }), run({ sent: null, run_status: 'cancelled', comment: '3', reason: 'intent_unsure' }),
    run({ channel: 'instagram_direct', conversation: 'd1' }), run({ channel: 'instagram_direct', conversation: 'd2', follow: { enabled: true }, sent_at: at(5) })],
  conversation_messages: [
    ...['1', '2', '3', '4'].map(id => message({ provider_message_id: `instagram_comments:${id}` })), message({ provider_message_id: 'facebook_comments:9', item: 'reaction' }),
    message({ direction: 'outbound', message_type: 'public_comment_reply', manual: 'true', delivery: 'sent', comment: '4', provider_message_id: 'manual' }),
    message({ conversation_id: 'd1', message_type: 'text', provider_message_id: 'a', occurred_at: at(2) }), message({ conversation_id: 'd2', message_type: 'text', provider_message_id: 'b', occurred_at: at(0) })],
  social_comments: [{ network: 'youtube', state: 'answered', reply_by: 'agent' }, { network: 'youtube', state: 'open', reply_by: null }],
  intelligence_events: [{ automation: 'r1', lead: 'ana' }, { automation: 'r1', lead: 'ana' }, { automation: 'r1', lead: null, ip: '1' }, { automation: 'apagada', lead: 'z' }],
  conversations: [{ id: 'c', channel: 'instagram_comments', person: 'ana' }, { id: 'd1', channel: 'instagram_direct', person: 'ana' }, { id: 'd2', channel: 'instagram_direct', person: 'bia' }],
};
const client = { from: (name: string) => { const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: tables[name], error: null }).then(ok) }; for (const k of ['select', 'eq', 'in', 'gte', 'order', 'range', 'contains']) q[k] = () => q; return q; } };
const mod = serverModuleHarness<typeof import('@/lib/social/comment-performance')>('src/lib/social/comment-performance.ts', { './comment-rules': { commentRules: async () => ({ rules: [{ ...rule, agentId: 'a' }], links: [], networks: [] }) }, './comments-model': model, './comment-links': { commentLinkTag: 'comment_automation' }, './performance-collect': { networkDay: () => '2027-01-03', shiftDay: () => '2026-12-27' } });

describe('resultados de comentários e direct', () => {
  it('conta cada comentário uma vez, sem curtidas, e separa agente de equipe', async () => {
    const r = await mod.commentPerformance(client as never, 'org', 7, false);
    expect(r.networks).toEqual([{ network: 'instagram', received: 4, agent: 2, person: 1 }, { network: 'facebook', received: 0, agent: 0, person: 0 }, { network: 'youtube', received: 2, agent: 1, person: 0 }, { network: 'threads', received: 0, agent: 0, person: 0 }, { network: 'tiktok', received: 0, agent: 0, person: 0 }]);
    expect(r.doubts).toBe(1);
  });
  it('só é resposta no direct o que veio depois do envio; cliques repetidos são da mesma pessoa', async () => {
    const r = await mod.commentPerformance(client as never, 'org', 7, false);
    expect(r.automations).toEqual([{ id: 'r1', name: 'Catálogo', network: 'instagram', active: true, sent: 2, replied: 1, clicks: 3, clickers: 2 }]);
    expect(r.direct[0]).toEqual({ network: 'instagram', talks: 2, answered: 1, agent: 1, person: 0 }); expect(r.followUps).toEqual({ sent: 1, replied: 0 });
    expect(commentTotals(r, 'youtube')).toMatchObject({ received: 2, answered: 1, sent: 0, talks: 0 }); expect(commentsForMax(r)).toMatchObject({ comentariosRecebidos: 6, respondidos: 4, cliquesNoBotao: 3 });
  });
});
