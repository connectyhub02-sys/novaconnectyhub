import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { graphId, inboxAsset, inboxGraph, loadInboxContext, type InboxContext } from '@/lib/meta/inbox-content';
import { selectedMetaAsset } from '@/lib/meta/ads-leads-context';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { readInsightValues } from '@/lib/meta/content-metrics';
import { insightAuthorization } from './insights-storage';
import { networkDay, shiftDay } from './performance-collect';
import { storyLifetimeMs, summarizeStories, type StoryRow, type StorySummary } from './stories-model';

/**
 * Keeps the numbers of Stories and Status. The networks only tell them while the story is on the air, so each profile is
 * read every hour and once more a little before the first of its stories disappears.
 */
const HOUR = 3600000, LAST_CALL = 12 * 60000;
type MetaTarget = 'instagram_story' | 'facebook_story';
type Found = { ids: string[]; insight: string; at: string; type: string };
const text = (v: unknown) => typeof v === 'string' ? v : '';
const columns = 'target,account_id,story_id,post_id,title,part,parts,published_at,expires_at,state,metrics,read_at,curve';

async function listed(ctx: InboxContext, target: MetaTarget): Promise<Found[]> {
  const network = target === 'instagram_story' ? 'instagram' : 'facebook', account = inboxAsset(ctx, network);
  const answer = await inboxGraph(ctx, network, `${account}/stories`, network === 'instagram' ? { fields: 'id,media_type,timestamp,caption', limit: '100' } : { limit: '100' });
  const rows = (Array.isArray(answer.data) ? answer.data : []) as Record<string, unknown>[];
  return rows.flatMap((r): Found[] => {
    if (network === 'instagram') { const at = Date.parse(text(r.timestamp)); return graphId(r.id) && Number.isFinite(at) ? [{ ids: [r.id], insight: r.id, at: new Date(at).toISOString(), type: text(r.media_type).toLowerCase() }] : []; }
    // The Page also lists the stories of years ago, as archived.
    const at = Number(r.creation_time) * 1000;
    return text(r.status).toLowerCase() === 'published' && graphId(r.post_id) && Number.isFinite(at) ? [{ ids: [text(r.media_id), r.post_id].filter(Boolean), insight: r.post_id, at: new Date(at).toISOString(), type: text(r.media_type) }] : [];
  }).filter(s => Date.parse(s.at) > Date.now() - storyLifetimeMs);
}

/** The numbers of one story, or 'few' when the network hides them because fewer than 5 people saw it. */
async function readStory(ctx: InboxContext, target: MetaTarget, id: string): Promise<Record<string, number> | 'few'> {
  const ask = async (metric: string) => readInsightValues(await inboxGraph(ctx, target === 'instagram_story' ? 'instagram' : 'facebook', `${id}/insights`, { metric }));
  if (target === 'facebook_story') {
    const v = await ask('story_media_view,story_total_media_view_unique,pages_fb_story_replies,pages_fb_story_shares,pages_fb_story_thread_lightweight_reactions');
    return clean({ views: v.story_media_view, reach: v.story_total_media_view_unique, replies: v.pages_fb_story_replies, shares: v.pages_fb_story_shares, reactions: v.pages_fb_story_thread_lightweight_reactions });
  }
  try { const v = await ask('views,reach,replies,shares,follows,profile_visits'); return clean({ views: v.views, reach: v.reach, replies: v.replies, shares: v.shares, follows: v.follows, profileVisits: v.profile_visits }); }
  catch (error) { if (Number((error as { cause?: { code?: unknown } }).cause?.code) === 10) return 'few'; throw error; }
}
const clean = (values: Record<string, unknown>) => Object.fromEntries(Object.entries(values).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1])));

/** Which publication of the panel each story came from. Posted by phone, it has none. */
async function origins(client: SupabaseClient, org: string, target: MetaTarget) {
  const since = new Date(Date.now() - storyLifetimeMs - 2 * HOUR).toISOString();
  const [videos, photos] = await Promise.all([
    client.from('social_deliveries').select('post_id,provider_id,parts:progress->parts,social_posts(draft)').eq('organization_id', org).eq('target', target).gte('updated_at', since).limit(200),
    client.from('content_pipeline_items').select('id,title,metadata').eq('organization_id', org).eq('content_type', 'meta_organic_post').gte('updated_at', since).limit(200)]);
  if (videos.error || photos.error) throw Error('Não foi possível consultar os envios.');
  const map = new Map<string, { post: string; title: string; part: number; parts: number }>();
  for (const d of videos.data as unknown as { post_id: string; provider_id: string | null; parts: { ids?: string[]; total?: number } | null; social_posts: { draft?: { title?: string; caption?: string } } | null }[]) {
    const ids = d.parts?.ids?.length ? d.parts.ids : d.provider_id ? [d.provider_id] : [];
    ids.forEach((id, i) => id && map.set(id, { post: d.post_id, title: d.social_posts?.draft?.title || d.social_posts?.draft?.caption || '', part: i + 1, parts: d.parts?.total ?? 1 }));
  }
  for (const p of photos.data as { id: string; title: string | null; metadata: Record<string, unknown> | null }[])
    for (const d of Array.isArray(p.metadata?.deliveries) ? p.metadata.deliveries as { id?: string }[] : []) if (d.id) map.set(d.id, { post: p.id, title: p.title ?? '', part: 1, parts: 1 });
  return map;
}

export async function syncStories(client: SupabaseClient, org: string, target: MetaTarget) {
  const network = target === 'instagram_story' ? 'instagram' : 'facebook';
  await assertOrganicPublishingAccess(client, org);
  const grant = await insightAuthorization(client, org, network), ctx = await loadInboxContext(client, org);
  if (inboxAsset(ctx, network) !== grant.account) throw Error('A conta mudou durante a leitura.');
  const live = await listed(ctx, target); if (!live.length) return { live: 0, until: null as string | null };
  const [from, known] = await Promise.all([origins(client, org, target),
    client.from('social_stories').select('story_id,metrics,curve,state').eq('organization_id', org).eq('target', target).eq('account_id', grant.account).gt('expires_at', new Date().toISOString())]);
  if (known.error) throw Error('Não foi possível consultar os Stories guardados.');
  const now = new Date().toISOString();
  for (const s of live) {
    const before = known.data.find(k => s.ids.includes(k.story_id)), origin = s.ids.map(id => from.get(id)).find(Boolean);
    // One story without an answer does not cost the others theirs.
    const read = await readStory(ctx, target, s.insight).catch(() => null), values = read && read !== 'few' ? read : null;
    const row = {
      organization_id: org, target, account_id: grant.account, story_id: before?.story_id ?? s.ids[0], integration_id: grant.integration, media_type: s.type.slice(0, 40) || null,
      ...(origin ? { post_id: origin.post, title: origin.title.slice(0, 200), part: origin.part, parts: origin.parts } : {}),
      published_at: s.at, expires_at: new Date(Date.parse(s.at) + storyLifetimeMs).toISOString(),
      ...(values && Object.keys(values).length ? { state: 'ready', metrics: { ...(before?.metrics as object | undefined), ...values }, curve: [...((before?.curve as unknown[] | undefined) ?? []), [Math.round(Date.now() / 1000), values.views ?? null]].slice(-40), read_at: now }
        : read === 'few' && before?.state !== 'ready' ? { state: 'few', read_at: now } : {}),
    };
    const saved = await client.from('social_stories').upsert(row, { onConflict: 'organization_id,target,account_id,story_id' });
    if (saved.error) throw Error('Não foi possível guardar os números dos Stories.');
  }
  return { live: live.length, until: live.map(s => new Date(Date.parse(s.at) + storyLifetimeMs).toISOString()).sort().find(at => Date.parse(at) - LAST_CALL > Date.now() + 60000) ?? null };
}
/** In one hour, or a little before the next story leaves the air, whichever comes first. */
export const nextStoryReading = (until: string | null, now = Date.now()) => new Date(Math.min(now + HOUR, until ? Math.max(now + 5 * 60000, Date.parse(until) - LAST_CALL) : Infinity)).toISOString();

/** A story just left the panel: its profile is read in the next round. */
export async function wakeStories(client: SupabaseClient, org: string, target: string) {
  if (target === 'instagram_story' || target === 'facebook_story') await client.from('social_story_state').upsert({ organization_id: org, target, next_at: new Date().toISOString() }, { onConflict: 'organization_id,target' });
}

export async function runDueStories(client: SupabaseClient) {
  const status = await client.rpc('refresh_status_stories');
  const [profiles, have] = await Promise.all([
    client.from('organization_integrations').select('organization_id,metadata').eq('provider_id', 'meta-ads').eq('status', 'connected').limit(1000),
    client.from('social_story_state').select('organization_id,target').limit(5000)]);
  if (profiles.error || have.error) throw Error('Não foi possível consultar os perfis.');
  const known = new Set(have.data.map(h => `${h.organization_id}:${h.target}`));
  const fresh = profiles.data.flatMap(p => ([['instagram_story', 'instagram_business_id'], ['facebook_story', 'facebook_page_id']] as const).filter(([t, key]) => selectedMetaAsset(p.metadata ?? {}, key) && !known.has(`${p.organization_id}:${t}`)).map(([target]) => ({ organization_id: p.organization_id as string, target })));
  if (fresh.length) await client.from('social_story_state').upsert(fresh, { onConflict: 'organization_id,target', ignoreDuplicates: true });
  const lease = randomUUID(), claimed = await client.rpc('claim_social_stories', { p_limit: 12, p_lease: lease });
  if (claimed.error) throw Error('Não foi possível iniciar a leitura dos Stories.');
  const results = await Promise.all((claimed.data as { organization_id: string; target: MetaTarget; failures: number }[]).map(async s => {
    const save = (values: Record<string, unknown>) => client.from('social_story_state').update({ ...values, lease_id: null, lease_until: null }).eq('organization_id', s.organization_id).eq('target', s.target).eq('lease_id', lease);
    try { const { live, until } = await syncStories(client, s.organization_id, s.target); await save({ failures: 0, error: null, completed_at: new Date().toISOString(), next_at: nextStoryReading(until) }); return live; }
    catch { const failures = s.failures + 1; await save({ failures, error: 'A última leitura não terminou. O painel tenta de novo sozinho.', next_at: new Date(Date.now() + Math.min(24 * HOUR, 10 * 60000 * 2 ** Math.min(failures - 1, 8))).toISOString() }); return -1; }
  }));
  return { profiles: results.length, live: results.filter(r => r > 0).reduce((a, r) => a + r, 0), failed: results.filter(r => r < 0).length, status: status.error ? null : status.data };
}

/** Who saw a Status, as WhatsApp tells it in the read receipts. Only people with receipts on are told. */
export function readStatusReceipt(payload: Record<string, unknown>): { ids: string[]; viewers: string[] } | null {
  const event = payload.event && typeof payload.event === 'object' ? payload.event as Record<string, unknown> : null;
  if (!event || ![event.chatid, event.Chat].some(c => text(c).startsWith('status@broadcast')) || !Array.isArray(event.MessageIDs)) return null;
  const seen = (state: unknown) => /^(read|played)$/i.test(text(state)), who = (...v: unknown[]) => v.map(text).find(Boolean)?.replace(/:\d+(?=@)/, '') ?? '';
  const viewers = Array.isArray(event.Receipts) ? (event.Receipts as Record<string, unknown>[]).filter(r => seen(r.state)).map(r => who(r.participant_pn, r.participant, r.participant_lid))
    : event.IsFromMe !== true && seen(event.Type ?? payload.state) ? [who(event.sender_pn, event.Sender, event.sender_lid)] : [];
  return { ids: event.MessageIDs.map(text).filter(id => /^[\w-]{8,80}$/.test(id)).slice(0, 50), viewers: [...new Set(viewers.filter(v => v && !v.startsWith('status@')))].slice(0, 500) };
}
export async function recordStatusReceipt(client: SupabaseClient, instance: { id: string; organization_id: string }, receipt: { ids: string[]; viewers: string[] }) {
  const rows = receipt.ids.flatMap(message_id => receipt.viewers.map(v => ({ whatsapp_instance_id: instance.id, message_id, viewer: createHash('sha256').update(`${instance.organization_id}:${v}`).digest('hex') })));
  if (rows.length) { const saved = await client.from('whatsapp_status_viewers').upsert(rows, { onConflict: 'whatsapp_instance_id,message_id,viewer', ignoreDuplicates: true }); if (saved.error) throw Error('Não foi possível guardar quem viu o Status.'); }
}
/** A Status posted by hand on the phone of the number also counts. */
export async function recordOwnStatus(client: SupabaseClient, instance: { id: string; organization_id: string }, message: Record<string, unknown>) {
  const id = text(message.messageid) || text(message.id).split(':').at(-1)!, raw = Number(message.messageTimestamp ?? 0), at = raw > 1e12 ? raw : raw * 1000, type = text(message.messageType);
  if (message.fromMe !== true || message.wasSentByApi === true || !/^[\w-]{8,80}$/.test(id) || !(at > Date.now() - storyLifetimeMs) || /protocol|reaction|senderkey|revoke|keep/i.test(type)) return;
  await client.from('social_stories').upsert({ organization_id: instance.organization_id, target: 'whatsapp_status', account_id: instance.id, story_id: id, title: text(message.text).slice(0, 200), media_type: type.slice(0, 40) || null, published_at: new Date(at).toISOString(), expires_at: new Date(at + storyLifetimeMs).toISOString() }, { onConflict: 'organization_id,target,account_id,story_id', ignoreDuplicates: true });
}

/** Sent by an automation, or everything else: publications and what was posted by phone. */
export type StoryOrigin = 'routine' | 'publication';
const read = async (client: SupabaseClient, org: string, since: string, column: 'published_at' | 'expires_at', origin?: StoryOrigin) => {
  const all: StoryRow[] = [];
  for (;;) {
    const base = client.from('social_stories').select(columns).eq('organization_id', org).gte(column, since), mine = origin === 'routine' ? base.not('routine_id', 'is', null) : origin ? base.is('routine_id', null) : base;
    const found = await mine.order('published_at').order('story_id').range(all.length, all.length + 999);
    if (found.error) throw Error('Não foi possível consultar os Stories.');
    all.push(...found.data as StoryRow[]); if (found.data.length < 1000 || all.length >= 20000) return all;
  }
};
export const storiesOnAir = (client: SupabaseClient, org: string) => read(client, org, new Date().toISOString(), 'expires_at');
/** The numbers of the period, today included: a story is read while it is on the air. */
export async function storyPerformance(client: SupabaseClient, org: string, days: number, all: boolean, now = Date.now(), origin?: StoryOrigin): Promise<StorySummary> {
  const today = networkDay(now), instant = (day: string) => new Date(`${day}T00:00:00-03:00`).toISOString();
  const from = all ? '2000-01-01T00:00:00.000Z' : instant(shiftDay(today, -days)), before = all ? null : instant(shiftDay(today, -days * 2));
  const oldest = client.from('social_stories').select('published_at').eq('organization_id', org), kept = origin === 'routine' ? oldest.not('routine_id', 'is', null) : origin ? oldest.is('routine_id', null) : oldest;
  const [rows, first] = await Promise.all([read(client, org, before ?? from, 'published_at', origin), kept.order('published_at').limit(1).maybeSingle()]);
  if (first.error) throw Error('Não foi possível consultar os Stories.');
  return summarizeStories(rows, from, before && first.data && first.data.published_at <= before ? before : null, first.data?.published_at ?? null);
}
