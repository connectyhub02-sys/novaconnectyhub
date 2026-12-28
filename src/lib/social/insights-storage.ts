import 'server-only';
import {isSocialProvider} from './policy';
import type { SupabaseClient } from '@supabase/supabase-js';
import { selectedMetaAsset } from '@/lib/meta/ads-leads-context';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { readSocialInsights } from './insights';
import { finiteMetric, type InsightKey, type SocialInsight } from './insights-model';
import { metricsMaxAge } from './sync-model';
import type { Target } from './publishing-policy';

export async function insightAuthorization(client: SupabaseClient, org: string, network: Target) {
  const social = isSocialProvider(network);
  const row = await client.from(social ? 'social_connections' : 'organization_integrations')
    .select(social ? 'id,status,selected_account_id,updated_at' : 'id,status,metadata,updated_at')
    .eq('organization_id', org).eq(social ? 'provider' : 'provider_id', social ? network : 'meta-ads').eq('status', 'connected').single();
  // Supabase's dynamic select does not infer a common row type.
  const data = row.data as unknown as { id: string; selected_account_id?: string; metadata?: Record<string, unknown>; updated_at: string } | null;
  if (row.error || !data) throw Error('Conecte a conta desta rede para consultar os resultados.');
  const account = social ? data.selected_account_id : selectedMetaAsset(data.metadata ?? {}, network === 'facebook' ? 'facebook_page_id' : 'instagram_business_id');
  if (!account) throw Error('Selecione o perfil da rede em Contas conectadas.');
  return { connection: social ? data.id : null, integration: social ? null : data.id, version: data.updated_at, account };
}
const authorization = insightAuthorization;
type Totals = Record<string, number>;
const numbersOf = (values: object): Totals => Object.fromEntries(Object.entries(values).filter(([, v]) => finiteMetric(v) !== null));
/** The list, the details and the results screen share the newest totals. readAt tells when numbers came: stats_at also marks empty answers.
 * Never fails the screen that read them. */
export async function rememberTotals(client: SupabaseClient, org: string, network: Target, read: Record<string, object>, account?: string) {
  try {
    const accountId = account ?? (await insightAuthorization(client, org, network)).account, now = Date.now();
    const good = Object.entries(read).map(([id, v]) => [id, numbersOf(v)] as const).filter(([, v]) => Object.keys(v).length);
    if (!good.length) return;
    const mine = { organization_id: org, network, account_id: accountId };
    const before = await client.from('social_remote_posts').select('external_id,stats').match(mine).in('external_id', good.map(([id]) => id));
    if (before.error) return;
    const old = new Map(before.data.map(r => [r.external_id as string, r.stats as Totals | null]));
    await Promise.all(good.filter(([id]) => old.has(id)).map(([id, v]) =>
      client.from('social_remote_posts').update({ stats: { ...old.get(id), ...v, readAt: now }, stats_at: new Date(now).toISOString() }).match(mine).eq('external_id', id)));
  } catch { /* the daily reading fills it */ }
}
export async function cachedSocialInsights(client: SupabaseClient, org: string, network: Target, ids: string[], detailed = false, asked = false) {
  const grant = await authorization(client, org, network), results: Record<string, SocialInsight> = {};
  const cached = await client.from('social_insight_cache').select('id,external_id,insight,detailed,collected_at,connection_id,integration_id')
    .eq('organization_id', org).eq('network', network).eq('account_id', grant.account).in('external_id', ids).gt('expires_at', new Date().toISOString());
  if (cached.error && !['42P01', 'PGRST205'].includes(cached.error.code)) throw Error('Não foi possível consultar as métricas armazenadas.');
  const available = cached.error ? [] : cached.data ?? [];
  const stored = await client.from('social_remote_posts').select('external_id,posted_at,stats').eq('organization_id', org).eq('network', network).eq('account_id', grant.account).in('external_id', ids);
  const posts = new Map((stored.error ? [] : stored.data ?? []).map(r => [r.external_id as string, r as { posted_at?: string; stats?: Totals | null }]));
  const missing: string[] = [], last = new Map<string, SocialInsight>();
  for (const id of ids) {
    const row = available.find(r => r.external_id === id && r.connection_id === grant.connection && r.integration_id === grant.integration);
    const cachedInsight=row?.insight as SocialInsight|undefined;
    const currentAnalytics = !detailed || (network === 'youtube' ? cachedInsight?.youtubeAnalyticsVersion===1 : network==='instagram'||network==='facebook' ? cachedInsight?.metaAnalyticsVersion===2 : true);
    if (cachedInsight) last.set(id, { ...cachedInsight, fetchedAt: row!.collected_at });
    if (row && currentAnalytics && (!detailed || row.detailed) && Date.now() - Date.parse(row.collected_at) < metricsMaxAge(network, posts.get(id)?.posted_at, Date.now(), asked)) results[id] = row.insight as SocialInsight;
    else missing.push(id);
  }
  if (missing.length) {
    let live: Record<string, SocialInsight> = {};
    // A network out of the air never erases the last good numbers.
    try { live = await readSocialInsights(client, org, network, missing, detailed); } catch (error) { if (missing.some(id => !last.has(id))) throw error; }
    // Revalidate after network I/O, including on schema-not-installed fallback.
    const current = await authorization(client, org, network);
    if (current.account !== grant.account || current.connection !== grant.connection || current.integration !== grant.integration || current.version !== grant.version) throw Error('A conexão mudou. Atualize a publicação.');
    for (const id of missing) {
      const kept = last.get(id);
      if (kept && !(live[id] && Object.keys(numbersOf(live[id].values)).length)) { delete live[id]; results[id] = { ...kept, refreshError: 'A rede não respondeu agora. Estes são os últimos números lidos.' }; }
    }
    await rememberTotals(client, org, network, Object.fromEntries(Object.entries(live).map(([id, v]) => [id, v.values])), grant.account);
    for (const [id, insight] of Object.entries(live)) {
      results[id] = insight;
      if (!cached.error && Object.values(insight.values).some(v => typeof v === 'number')) {
        const saved = await client.rpc('save_social_insight', { p_org: org, p_network: network, p_account: grant.account, p_external: id, p_connection: grant.connection, p_integration: grant.integration, p_version: current.version, p_insight: insight, p_detailed: detailed });
        if (saved.error) throw Error('A conexão mudou ou o histórico não pôde ser salvo. Atualize para conferir.');
        const existing = available.find(r => r.external_id === id);
        if (existing) existing.id = saved.data; else available.push({ id: saved.data, external_id: id, insight, detailed, collected_at: insight.fetchedAt, connection_id: grant.connection, integration_id: grant.integration });
      }
    }
  }
  // The list or the daily round may have read this post after the details were kept.
  for (const [id, insight] of Object.entries(results)) {
    const { readAt, ...totals } = numbersOf(posts.get(id)?.stats ?? {});
    if (!readAt || readAt <= Date.parse(insight.fetchedAt)) continue;
    for (const [key, value] of Object.entries(totals)) if (key in insight.values && !insight.rangeMetrics?.includes(key as InsightKey)) insight.values[key as InsightKey] = value;
    insight.fetchedAt = new Date(readAt).toISOString(); delete insight.refreshError;
  }
  if (detailed && !cached.error) for (const [id, insight] of Object.entries(results)) {
    if (insight.series?.length) continue;
    const source = available.find(r => r.external_id === id); if (!source) continue;
    const observations = await client.from('social_insight_observations').select('observed_at,metrics').eq('source_id', source.id).gt('observed_at', new Date(Date.now() - 30 * 86400000).toISOString()).order('observed_at', { ascending: false }).limit(720);
    if (!observations.error) {
      insight.series = observations.data.reverse().map(r => ({ date: r.observed_at, views: r.metrics?.views ?? null, watchSeconds: r.metrics?.watchSeconds ?? null }));
      insight.seriesKind = 'observations';
    }
  }
  const finalGrant = await authorization(client, org, network);
  if (JSON.stringify(finalGrant) !== JSON.stringify(grant)) throw Error('A conexão mudou. Atualize a publicação.');
  return results;
}
export async function syncSocialInsights(client: SupabaseClient) {
  // Retention runs even while provider polling is disabled.
  const expired = await client.from('social_insight_cache').delete().lt('expires_at', new Date().toISOString());
  if (expired.error) {
    if (['42P01', 'PGRST205'].includes(expired.error.code)) return { available: false, updated: 0 };
    throw Error('Não foi possível concluir a retenção das métricas sociais.');
  }
  const history = await client.from('social_insight_observations').delete().lt('observed_at', new Date(Date.now() - 30 * 86400000).toISOString());
  if (history.error) throw Error('Não foi possível concluir a retenção do histórico social.');
  if (process.env.SOCIAL_INSIGHTS_SYNC_ENABLED !== 'true') return { available: false, updated: 0, disabled: true };
  const due = await client.from('social_insight_cache').select('id,organization_id,network,external_id').lte('next_sync_at', new Date().toISOString()).order('next_sync_at').limit(2);
  if (due.error) return { available: false, updated: 0 };
  let updated = 0;
  for (const row of due.data) {
    // A small claim window also throttles failures and parallel sweeps.
    const claimed = await client.from('social_insight_cache').update({ next_sync_at: new Date(Date.now() + 3600000).toISOString() }).eq('id', row.id).lte('next_sync_at', new Date().toISOString()).select('id').maybeSingle();
    if (!claimed.data) continue;
    try { await assertOrganicPublishingAccess(client, row.organization_id); await cachedSocialInsights(client, row.organization_id, row.network as Target, [row.external_id], true); updated++; } catch { /* Independent account failure; retained data expires. */ }
  }
  return { available: true, updated };
}
