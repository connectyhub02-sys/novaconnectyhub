import { contentReferenceKey, type ContentReference } from './content-groups-model';
import type { ContentDelivery, ContentPost } from './content-view';
import { momentTargets, type MomentTarget } from './video-parts';

/** What each Story and Status got, for the list, the dashboard and Max. A number the network did not tell is null, never zero. */
export type StoryRow = { target: MomentTarget; account_id: string; story_id: string; post_id: string | null; title: string; part: number; parts: number; published_at: string; expires_at: string; state: 'waiting' | 'few' | 'ready'; metrics: Record<string, unknown>; read_at: string | null; /** [second, views] of each hourly reading. */ curve?: [number, number | null][] | null };
export const storyLifetimeMs = 24 * 3600000;
export const storyNames: Record<MomentTarget, string> = { instagram_story: 'Stories do Instagram', facebook_story: 'Stories do Facebook', whatsapp_status: 'Status do WhatsApp' };
const count = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
const add = (values: (number | null)[]) => values.some(v => v !== null) ? values.reduce<number>((a, v) => a + (v ?? 0), 0) : null;

export type LiveMoment = { target: MomentTarget; parts: number; views: number | null; few: boolean; until: string; /** Part by part, when the network was already read. */ each: { part: number; views: number | null; few: boolean }[] };
/**
 * Where a publication is on the air right now. A story read from the network counts by itself; one sent some minutes ago,
 * not read yet, counts by its delivery.
 */
export function liveMoments(row: { post: ContentPost | null; sourcePost?: ContentPost; refs: { key: string }[] }, posts: ContentPost[], deliveries: ContentDelivery[], stories: StoryRow[], now: number): LiveMoment[] {
  const keys = new Set(row.refs.map(r => r.key)), own = row.post ?? row.sourcePost;
  const ids = new Set(posts.filter(p => p.id === own?.id || (p.draft.origin as ContentReference[] | undefined)?.some(o => keys.has(contentReferenceKey(o)))).map(p => p.id));
  if (own) ids.add(own.id);
  return momentTargets.flatMap((target): LiveMoment[] => {
    const read = stories.filter(s => s.target === target && s.post_id && (ids.has(s.post_id) || ids.has(`meta:${s.post_id}`)) && Date.parse(s.expires_at) > now);
    if (read.length) return [{ target, parts: read.length, views: add(read.map(s => count(s.metrics.views))), few: read.some(s => s.state === 'few'), until: read.map(s => s.expires_at).sort()[0],
      each: read.map(s => ({ part: s.part, views: count(s.metrics.views), few: s.state === 'few' })).sort((a, b) => a.part - b.part) }];
    const sent = deliveries.filter(d => d.target === target && ids.has(d.post_id) && d.status === 'published' && Date.parse(d.updated_at ?? '') > now - storyLifetimeMs);
    return sent.length ? [{ target, parts: sent[0].parts?.total ?? 1, views: null, few: false, until: new Date(Date.parse(sent[0].updated_at!) + storyLifetimeMs).toISOString(), each: [] }] : [];
  });
}

export type StoryNetwork = { target: MomentTarget; stories: number; views: number | null; /** Views of the period before; null when there is nothing to compare. */ before: number | null; reach: number | null; interactions: number | null; /** Stories whose number the network did not give. */ silent: number };
export type StoryPart = { part: number; views: number; contents: number };
export type StoryTop = { target: MomentTarget; title: string; date: string; parts: number; views: number };
/** Views by how long the Story was on the air when they arrived. */
export type StoryPace = { label: string; views: number };
const paceSteps = [[3, 'até 3 h'], [6, '3 a 6 h'], [12, '6 a 12 h'], [24.5, '12 a 24 h']] as const;
export type StorySummary = { pace?: StoryPace[]; since: string | null; networks: StoryNetwork[]; parts: Record<MomentTarget, StoryPart[]>; days: { date: string; views: Partial<Record<MomentTarget, number>> }[]; top: StoryTop[] };
const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Only what arrived between two near readings has a known hour; the rest would be a guess. */
function storyPace(rows: StoryRow[]): StoryPace[] {
  const totals = paceSteps.map(([, label]) => ({ label, views: 0 }));
  for (const r of rows) {
    let at = Date.parse(r.published_at) / 1000, seen = 0;
    const born = at;
    for (const [second, views] of r.curve ?? []) {
      if (typeof views !== 'number') continue;
      const step = paceSteps.findIndex(([limit]) => second - born <= limit * 3600);
      if (second - at <= 3 * 3600 && step >= 0 && views > seen) totals[step].views += views - seen;
      at = second; seen = Math.max(seen, views);
    }
  }
  return totals.some(t => t.views) ? totals : [];
}
/** Everything of one period. `from` is the first instant; `before`, the first instant of the period it is compared with. */
export function summarizeStories(rows: StoryRow[], from: string, before: string | null, since: string | null): StorySummary {
  const inside = rows.filter(r => r.published_at >= from), past = before ? rows.filter(r => r.published_at >= before && r.published_at < from) : [];
  const views = (r: StoryRow) => count(r.metrics.views);
  const contents = new Map<string, StoryRow[]>();
  for (const r of inside) { const key = `${r.target}:${r.post_id ?? r.story_id}`; contents.set(key, [...(contents.get(key) ?? []), r]); }
  const days = new Map<string, Partial<Record<MomentTarget, number>>>();
  for (const r of inside) { const v = views(r); if (v === null) continue; const date = local.format(new Date(r.published_at)), d = days.get(date) ?? {}; d[r.target] = (d[r.target] ?? 0) + v; days.set(date, d); }
  return {
    since, pace: storyPace(inside),
    networks: momentTargets.flatMap((target): StoryNetwork[] => {
      const own = inside.filter(r => r.target === target); if (!own.length) return [];
      return [{ target, stories: own.length, views: add(own.map(views)), before: add(past.filter(r => r.target === target).map(views)), reach: add(own.map(r => count(r.metrics.reach))),
        interactions: add(own.flatMap(r => ['replies', 'reactions', 'shares'].map(k => count(r.metrics[k])))), silent: own.filter(r => views(r) === null).length }];
    }),
    // Only contents in parts whose every part was read: comparing different contents would say nothing about who stayed.
    parts: Object.fromEntries(momentTargets.map(target => {
      const whole = [...contents.values()].filter(list => list[0].target === target && list[0].parts > 1 && new Set(list.map(r => r.part)).size === list[0].parts && list.every(r => views(r) !== null));
      const by = new Map<number, StoryPart>();
      for (const r of whole.flat()) { const p = by.get(r.part) ?? { part: r.part, views: 0, contents: 0 }; p.views += views(r)!; p.contents++; by.set(r.part, p); }
      return [target, [...by.values()].sort((a, b) => a.part - b.part)];
    })) as StorySummary['parts'],
    days: [...days].map(([date, v]) => ({ date, views: v })).sort((a, b) => a.date.localeCompare(b.date)),
    // The most seen part says how many were reached by a content; adding the parts would count the same people again.
    top: [...contents.values()].flatMap((list): StoryTop[] => { const best = Math.max(...list.map(r => views(r) ?? -1)); return best < 0 ? [] : [{ target: list[0].target, title: list[0].title.replace(/\s+/g, ' ').trim() || 'Sem texto', date: list.map(r => r.published_at).sort()[0], parts: list.length, views: best }]; }).sort((a, b) => b.views - a.views).slice(0, 5),
  };
}
/** The short version Max reads aloud. */
export function storiesForMax(s: StorySummary) {
  return { contandoDesde: s.since, redes: s.networks.map(n => ({ lugar: storyNames[n.target], publicados: n.stories, visualizacoes: n.views, visualizacoesPeriodoAnterior: n.before, alcanceSomado: n.reach, respostasReacoesECompartilhamentos: n.interactions, semNumeroDaRede: n.silent })),
    quemViuCadaParte: momentTargets.filter(t => s.parts[t].length).map(t => ({ lugar: storyNames[t], partes: s.parts[t].map(p => ({ parte: p.part, visualizacoes: p.views })) })),
    emQuantasHorasChegamAsVisualizacoes: (s.pace ?? []).map(p => ({ tempoNoAr: p.label, visualizacoes: p.views })),
    maisVistos: s.top.map(t => ({ lugar: storyNames[t.target], titulo: t.title, data: t.date.slice(0, 10), visualizacoes: t.views })),
    avisos: ['O Instagram só informa a partir de 5 pessoas.', 'No Status, o WhatsApp só conta quem deixa a confirmação de leitura ligada.'] };
}
