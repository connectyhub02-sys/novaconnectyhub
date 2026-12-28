import type { InboxPost } from '@/lib/meta/inbox-model';
import type { Target } from './publishing-policy';

export type SocialRemotePost = Omit<InboxPost, 'network'> & { network: Target; accountId?: string; title?: string; /** It was here and is no longer listed by the network. */ removed?: boolean };
export const metricKeys = ['views', 'reach', 'likes', 'comments', 'shares', 'saved', 'commonInteractions', 'interactions', 'watchSeconds', 'averageWatchSeconds', 'subscribers', 'skipRate', 'reposts', 'facebookViews', 'crosspostedViews'] as const;
export type InsightKey = typeof metricKeys[number];
export type InsightValues = Record<InsightKey, number | null>;
export type MetricSeriesPoint = { date: string; views: number | null; watchSeconds: number | null };
export type AdvancedReportKey = 'retention' | 'traffic' | 'countries' | 'demographics';
export type AdvancedReport = { status: 'available' | 'empty' | 'unavailable'; since: string; until: string; axis?: 'provider'; unit?: 'views'; period?: 'lifetime'; rows: { label: string; value: number }[] };
export type SocialInsight = {
  network: Target; id: string; accountId: string; fetchedAt: string;
  values: InsightValues; missingPermissions: string[]; unavailableReason?: string;
  period: 'lifetime' | 'report_range'; since?: string; until?: string;
  rangeMetrics?: InsightKey[];
  series?: MetricSeriesPoint[]; seriesKind?: 'daily' | 'observations';
  advanced?: Partial<Record<AdvancedReportKey, AdvancedReport>>;
  youtubeAnalyticsVersion?: 1;
  metaAnalyticsVersion?: 2;
  /** The network did not answer now: these are the last good numbers, from fetchedAt. */
  refreshError?: string;
};
export const emptyInsightValues = (): InsightValues => Object.fromEntries(metricKeys.map(key => [key, null])) as InsightValues;
export const finiteMetric = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
export const metricNames: Record<InsightKey, string> = { views: 'Visualizações', reach: 'Alcance', likes: 'Curtidas e reações', comments: 'Comentários', shares: 'Compartilhamentos', saved: 'Salvamentos', commonInteractions: 'Curtidas + comentários', interactions: 'Interações da rede', watchSeconds: 'Tempo assistido', averageWatchSeconds: 'Tempo médio assistido', subscribers: 'Inscritos ganhos', skipRate: 'Taxa de pulos (3 s)', reposts: 'Reposts', facebookViews: 'Visualizações no Facebook (via Instagram)', crosspostedViews: 'Visualizações cruzadas (Instagram + Facebook)' };

/** Cross-platform unique reach and averages cannot be added. Coverage is per metric. */
export function aggregateInsights(items: Pick<SocialInsight, 'values' | 'period' | 'rangeMetrics'>[], expected: number, key: InsightKey) {
  const individualOnly = key === 'reach' || key === 'averageWatchSeconds' || key === 'watchSeconds' || key === 'interactions' || key === 'skipRate' || key === 'facebookViews' || key === 'crosspostedViews';
  const available = items.filter(item => finiteMetric(item.values[key]) !== null);
  const comparable = available.every(item => item.period === 'lifetime' && !item.rangeMetrics?.includes(key));
  return {
    value: individualOnly || !comparable || !available.length ? null : available.reduce((total, item) => total + item.values[key]!, 0),
    available: available.length, expected, partial: available.length < expected, individualOnly,
    label: individualOnly ? 'Ver por rede' : !comparable ? 'Períodos diferentes' : available.length < expected ? `Parcial · ${available.length} de ${expected} redes` : `${expected} ${expected === 1 ? 'rede' : 'redes'}`,
  };
}
export function validSocialId(network: Target, id: string) {
  return network === 'linkedin' ? /^urn:li:(share|ugcPost):\d+$/.test(id) : network === 'youtube' ? /^[A-Za-z0-9_-]{11}$/.test(id) : network === 'facebook' ? /^\d+(?:_\d+)?$/.test(id) : /^\d+$/.test(id);
}
export function formatInsightValue(key: InsightKey, value: number | null) {
  if (value == null || !Number.isFinite(value)) return '—';
  if (key === 'skipRate') return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  if (key === 'watchSeconds') return `${(value / 3600).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;
  if (key === 'averageWatchSeconds') return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`;
  return value.toLocaleString('pt-BR');
}

/** Compare only identical observation buckets. Daily reports are a different unit. */
export function compareObservationSeries(items: SocialInsight[]) {
  const sources = items.filter(i => i.seriesKind === 'observations' && i.series?.length);
  const dates = [...new Set(sources.flatMap(i => i.series!.map(p => p.date)))].sort();
  const points = dates.map(date => {
    const values = Object.fromEntries(sources.map(i => [i.network, finiteMetric(i.series!.find(p => p.date === date)?.views)]));
    const all = Object.values(values);
    return { date, ...values, total: all.length && all.every(v => v !== null) ? all.reduce<number>((sum, v) => sum + v!, 0) : null };
  });
  return { points, networks: sources.map(i => i.network) };
}
