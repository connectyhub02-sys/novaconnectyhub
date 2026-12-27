import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/whatsapp/outbound-delivery', () => ({ dispatchWhatsappOutbound: vi.fn(), whatsappProviderFetch: vi.fn() }));
import { parseSocialDraft } from '@/lib/social/publishing-policy';
import { channelAccepts, parseWhatsappChoice, parseWhatsappExtra, pickedOptions, statusText, whatsappSteps } from '@/lib/social/whatsapp-extra';
import { readChannelMessages, readGroupAnswer, readGroupReceipt } from '@/lib/social/whatsapp-posts';
import { summarizeWhatsappPosts, type WhatsappPostRow } from '@/lib/social/whatsapp-posts-model';
import { canRepeat, republishOptions } from '@/lib/social/republish-plan';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', G = '33333333-3333-4333-8333-333333333333';
const base = { mediaId: '', title: 'Aviso', caption: '', hashtags: '', targets: ['whatsapp_groups'], captions: {}, timezone: 'America/Sao_Paulo', facebookFormat: 'reel', youtube: { privacy: 'unlisted', madeForKids: null, synthetic: false }, tiktok: { privacy: '', comments: false, duet: false, stitch: false, ownBrand: false, branded: false, consent: false } };
const poll = { kind: 'poll', question: 'Qual dia?', options: ['Sábado', 'Domingo'], many: false } as const;

describe('what a publication carries on WhatsApp', () => {
  it('accepts a poll only for groups, without any file', () => {
    const draft = parseSocialDraft({ ...base, whatsapp: { targetIds: [G], extra: poll } });
    expect(draft.whatsapp).toEqual({ targetIds: [G], extra: poll }); expect(draft.mediaId).toBe('');
  });
  it('asks for a text or a file when there is nothing to send, and refuses other networks without a file', () => {
    expect(() => parseSocialDraft({ ...base, whatsapp: { targetIds: [G] } })).toThrow('Escreva um texto');
    expect(() => parseSocialDraft({ ...base, targets: ['whatsapp_status', 'whatsapp_groups'], whatsapp: { statusIds: [A], targetIds: [G], extra: poll } })).toThrow('Escreva um texto');
    expect(() => parseSocialDraft({ ...base, caption: 'Oi', targets: ['whatsapp_groups', 'instagram'], whatsapp: { targetIds: [G] } })).toThrow();
  });
  it('keeps the Status of several numbers', () => { expect(parseWhatsappChoice({ statusIds: [A, B, A] }, ['whatsapp_status'])).toEqual({ statusIds: [A, B] }); expect(() => parseWhatsappChoice({ statusIds: [] }, ['whatsapp_status'])).toThrow(); });
  it('refuses combinations WhatsApp does not show', () => {
    const link = { type: 'link', label: 'Ver', value: 'https://x.com.br/a' }, reply = { type: 'reply', label: 'Quero' }, copy = { type: 'copy', label: 'Copiar', value: 'ABC' };
    expect(() => parseWhatsappExtra({ kind: 'buttons', buttons: [link, reply] })).toThrow('não se misturam');
    expect(() => parseWhatsappExtra({ kind: 'buttons', buttons: [link, copy] })).toThrow('sozinho');
    expect(() => parseWhatsappExtra({ kind: 'buttons', buttons: [{ ...link, value: 'http://x.com' }] })).toThrow('https');
    expect(() => parseWhatsappExtra({ kind: 'buttons', buttons: [{ ...link, label: 'a|b' }] })).toThrow();
    expect(() => parseWhatsappExtra({ kind: 'poll', question: 'x', options: ['a', 'A'], many: false })).toThrow('repetidas');
    expect(parseWhatsappExtra({ kind: 'buttons', buttons: [{ type: 'call', label: 'Ligar', value: '(48) 99999-0000' }] })).toMatchObject({ buttons: [{ value: '+5548999990000' }] });
    expect(channelAccepts(poll as never)).toBe(false);
    expect(() => parseWhatsappChoice({ channelIds: [G], extra: poll }, ['whatsapp_channel'])).toThrow('canal');
  });
  it('writes each message the group receives', () => {
    const video = [{ url: 'https://f/v.mp4', type: 'video' as const }], link = { kind: 'buttons' as const, buttons: [{ type: 'link' as const, label: 'Comprar', value: 'https://loja/x' }] };
    expect(whatsappSteps({ files: video, text: 'Oferta', extra: link, channel: false })).toEqual([{ path: '/send/menu', body: { type: 'button', text: 'Oferta', choices: ['Comprar|https://loja/x'], file: 'https://f/v.mp4', mimetype: 'video' } }]);
    expect(whatsappSteps({ files: video, text: 'Oferta', extra: link, channel: true })).toEqual([{ path: '/send/media', body: { type: 'video', file: 'https://f/v.mp4', text: 'Oferta\n\n👉 Comprar: https://loja/x' } }]);
    expect(whatsappSteps({ files: [], text: '', extra: { ...poll, options: [...poll.options], many: true }, channel: false })).toEqual([{ path: '/send/menu', body: { type: 'poll', text: 'Qual dia?', choices: ['Sábado', 'Domingo'], selectableCount: 2 } }]);
    expect(whatsappSteps({ files: video, text: 'Oi', extra: { kind: 'list', open: 'Ver', options: [{ title: 'Um', note: 'n' }, { title: 'Dois' }] }, channel: false }).map(s => s.path)).toEqual(['/send/media', '/send/menu']);
    expect(whatsappSteps({ files: [], text: 'Só texto', channel: false })).toEqual([{ path: '/send/text', body: { text: 'Só texto', linkPreview: true } }]);
  });
  it('reads which option was chosen', () => {
    expect(pickedOptions(['Sim', 'Não'], { id: 'pub_2', text: 'qualquer' })).toEqual(['Não']);
    expect(pickedOptions(['Sim', 'Não', 'Talvez'], { id: '', text: 'Sim, Talvez' })).toEqual(['Sim', 'Talvez']);
    expect(pickedOptions(['Sim, claro', 'Não'], { id: '', text: 'sim, claro' })).toEqual(['Sim, claro']); expect(pickedOptions(['Sim'], { id: '', text: '' })).toEqual([]);
  });
  it('takes links out of a Status', () => { expect(statusText('Veja https://x.com/a hoje')).toBe('Veja  hoje'); });
});
describe('what the groups answer', () => {
  it('reads the readers of a group and nobody else', () => {
    expect(readGroupReceipt({ event: { Chat: '1@g.us', MessageIDs: ['3EB0AAAA0001'], Receipts: [{ state: 'Read', participant_pn: '5548999990000:12@s.whatsapp.net' }, { state: 'Delivered', participant_pn: '5548999990001@s.whatsapp.net' }] } })).toEqual({ ids: ['3EB0AAAA0001'], readers: ['5548999990000@s.whatsapp.net'] });
    expect(readGroupReceipt({ event: { Chat: '5548999990000@s.whatsapp.net', Type: 'read', Sender: 'x', MessageIDs: ['3EB0AAAA0001'] } })).toBeNull();
  });
  it('tells a vote, a tap, a reaction and a reply apart', () => {
    const m = { chatid: '1@g.us', sender_pn: '5548999990000@s.whatsapp.net', senderName: 'Ana', quoted: '3EB0AAAA0001' };
    expect(readGroupAnswer({ ...m, messageType: 'PollUpdateMessage', vote: 'Sábado' })).toMatchObject({ kind: 'choice', vote: true, answer: { text: 'Sábado' } });
    expect(readGroupAnswer({ ...m, messageType: 'ListResponseMessage', buttonOrListid: 'pub_1', text: 'Um' })).toMatchObject({ kind: 'choice', vote: false, answer: { id: 'pub_1' } });
    expect(readGroupAnswer({ ...m, messageType: 'ReactionMessage', reaction: '3EB0AAAA0002', text: '🔥' })).toMatchObject({ kind: 'reaction', id: '3EB0AAAA0002' });
    expect(readGroupAnswer({ ...m, messageType: 'ExtendedTextMessage', text: 'legal' })).toMatchObject({ kind: 'reply' });
    expect(readGroupAnswer({ ...m, fromMe: true, text: 'eu' })).toBeNull(); expect(readGroupAnswer({ ...m, chatid: '55@s.whatsapp.net', text: 'oi' })).toBeNull();
  });
  it('reads the views of a channel whatever the spelling', () => { expect(readChannelMessages({ messages: [{ MessageServerID: 101, ViewsCount: 42, ReactionCounts: { '🔥': 3 }, Message: { conversation: 'Oi' } }] })).toEqual([{ ids: ['101'], text: 'Oi', views: 42, reactions: 3 }]); });
});
describe('the numbers in Desempenho', () => {
  const row = (p: Partial<WhatsappPostRow>): WhatsappPostRow => ({ whatsapp_instance_id: A, key: `social_${G}_x`, target_jid: '1@g.us', kind: 'group', origin: 'publication', post_id: G, title: 'Oferta', place: 'Clientes', published_at: '2026-12-20T12:00:00.000Z', audience: 100, extra: null, options: [], reads: null, views: null, reactions: null, replies: null, clicks: null, clickers: null, answers: null, choices: {}, ...p });
  it('counts one post in two groups once and never turns unknown into zero', () => {
    const s = summarizeWhatsappPosts([row({ reads: 10, clicks: 2, clickers: 1 }), row({ whatsapp_instance_id: B, target_jid: '2@g.us', key: `social_${G}_y`, place: 'VIP' })], '2026-12-01', null, { [A]: 'Loja' }, null);
    expect(s).toMatchObject({ posts: 1, seen: 10, clicks: 2, clickers: 1, answers: null, publications: 1, routines: 0 });
    expect(s.places.map(p => [p.name, p.number, p.seen])).toEqual([['Clientes', 'Loja', 10], ['VIP', '', null]]); expect(s.top[0]).toMatchObject({ places: 2, clicks: 2 });
  });
});
describe('taking a published content to groups', () => {
  it('may repeat in groups and takes photos', () => {
    expect(canRepeat('whatsapp_groups')).toBe(true); expect(canRepeat('whatsapp_channel')).toBe(false);
    const photos = { kind: 'carousel' as const, items: [{ type: 'image' as const }, { type: 'image' as const }] };
    expect(republishOptions({ media: photos as never, published: [], networks: ['whatsapp_groups', 'whatsapp_status', 'youtube'], facebookVideo: false }).map(o => o.state)).toEqual(['ready', 'ready', 'blocked']);
  });
});
