/** What the posts in WhatsApp groups and channels got. A number WhatsApp did not tell is null, never zero. */
export type WhatsappPostRow = {
  whatsapp_instance_id: string; key: string; target_jid: string; kind: 'group' | 'channel'; origin: 'publication' | 'routine'; post_id: string | null; routine_id?: string | null;
  title: string; place: string; published_at: string; audience: number | null; extra: 'buttons' | 'list' | 'poll' | null; options: string[];
  reads: number | null; views: number | null; reactions: number | null; replies: number | null; clicks: number | null; clickers: number | null; answers: number | null; choices: Record<string, number>;
  /** Of who clicked: back at another time, and already a contact. */
  returned?: number | null; identified?: number | null;
};
export type PlaceTotals = { posts: number; seen: number | null; clicks: number | null; answers: number | null; reactions: number | null; replies: number | null };
export type WhatsappPlace = PlaceTotals & { id: string; kind: 'group' | 'channel'; name: string; number: string; audience: number | null };
/** One automation: what everything it sent brought back, in groups, channels, Status and Stories. */
export type RoutineResult = PlaceTotals & { id: string; name: string; active: boolean; clickers: number | null; returned: number | null; identified: number | null; stories: number; storyViews: number | null; options: { label: string; count: number }[]; bestPlace: string | null; last: string };
export type RoutineStory = { routine_id: string; published_at: string; views: number | null };
export type WhatsappPostsSummary = PlaceTotals & {
  clickers: number | null; returned: number | null; identified: number | null; publications: number; routines: number; since: string | null; seenBefore: number | null;
  places: WhatsappPlace[]; top: { key: string; title: string; date: string; places: number; seen: number | null; clicks: number | null; answers: number | null; extra: WhatsappPostRow['extra'] }[];
};
const add = (values: (number | null)[]) => values.some(v => v !== null) ? values.reduce<number>((a, v) => a + (v ?? 0), 0) : null;
/** Readers in a group, views in a channel. */
export const seenOf = (r: Pick<WhatsappPostRow, 'kind' | 'reads' | 'views'>) => r.kind === 'channel' ? r.views : r.reads;
const totals = (rows: WhatsappPostRow[]): PlaceTotals => ({ posts: new Set(rows.map(r => r.key.split('_').slice(0, 2).join('_'))).size, seen: add(rows.map(seenOf)), clicks: add(rows.map(r => r.clicks)), answers: add(rows.map(r => r.answers)), reactions: add(rows.map(r => r.reactions)), replies: add(rows.map(r => r.replies)) });
const funnel = (rows: WhatsappPostRow[]) => ({ clickers: add(rows.map(r => r.clickers)), returned: add(rows.map(r => r.returned ?? null)), identified: add(rows.map(r => r.identified ?? null)) });
const postKey = (r: WhatsappPostRow) => r.post_id ?? r.key.split('_').slice(0, 2).join('_');
const group = <T,>(list: T[], key: (v: T) => string) => { const map = new Map<string, T[]>(); for (const v of list) { const k = key(v), l = map.get(k); if (l) l.push(v); else map.set(k, [v]); } return map; };

/** Every routine that sent something in the period, the ones that bring people first. */
export function summarizeRoutines(all: WhatsappPostRow[], stories: RoutineStory[], names: Record<string, { name: string; active: boolean }>, from: string): RoutineResult[] {
  const rows = group(all.filter(r => r.origin === 'routine' && r.routine_id && r.published_at >= from), r => r.routine_id!), shown = group(stories.filter(s => s.published_at >= from), s => s.routine_id);
  return [...new Set([...rows.keys(), ...shown.keys()])].map(id => {
    const mine = rows.get(id) ?? [], st = shown.get(id) ?? [], counts = new Map<string, number>();
    for (const r of mine) for (const o of r.options) counts.set(o, (counts.get(o) ?? 0) + (r.choices[o] ?? 0));
    const weight = (l: WhatsappPostRow[]) => l.reduce((a, r) => a + (r.clicks ?? 0) + (r.answers ?? 0), 0) || l.reduce((a, r) => a + (seenOf(r) ?? 0), 0) / 1e6;
    const best = [...group(mine, r => r.target_jid).values()].sort((a, b) => weight(b) - weight(a))[0];
    return { id, name: names[id]?.name || 'Rotina', active: names[id]?.active ?? false, ...totals(mine), ...funnel(mine), stories: st.length, storyViews: add(st.map(s => s.views)),
      options: [...counts].map(([label, count]) => ({ label, count })).filter(o => o.count).sort((a, b) => b.count - a.count).slice(0, 5), bestPlace: best && weight(best) ? best.find(r => r.place)?.place ?? null : null,
      last: [...mine, ...st].reduce((a, r) => r.published_at > a ? r.published_at : a, '') };
  }).sort((a, b) => (b.clicks ?? 0) + (b.answers ?? 0) - (a.clicks ?? 0) - (a.answers ?? 0) || (b.seen ?? 0) + (b.storyViews ?? 0) - (a.seen ?? 0) - (a.storyViews ?? 0) || b.posts - a.posts);
}
export function summarizeWhatsappPosts(all: WhatsappPostRow[], from: string, before: string | null, numbers: Record<string, string>, since: string | null): WhatsappPostsSummary {
  const inside = all.filter(r => r.published_at >= from), past = before ? all.filter(r => r.published_at >= before && r.published_at < from) : [];
  return {
    ...totals(inside), ...funnel(inside), since, seenBefore: add(past.map(seenOf)),
    publications: totals(inside.filter(r => r.origin === 'publication')).posts, routines: totals(inside.filter(r => r.origin === 'routine')).posts,
    places: [...group(inside, r => `${r.whatsapp_instance_id}:${r.target_jid}`)].map(([id, rows]) => ({ id, kind: rows[0].kind, name: rows.find(r => r.place)?.place || (rows[0].kind === 'channel' ? 'Canal' : 'Grupo'), number: numbers[rows[0].whatsapp_instance_id] ?? '', audience: rows.map(r => r.audience).filter((v): v is number => v !== null).at(-1) ?? null, ...totals(rows) }))
      .sort((a, b) => (b.seen ?? 0) + (b.clicks ?? 0) + (b.answers ?? 0) - (a.seen ?? 0) - (a.clicks ?? 0) - (a.answers ?? 0) || b.posts - a.posts),
    top: [...group(inside, postKey)].map(([key, rows]) => ({ key, title: rows[0].title || 'Publicação sem texto', date: rows[0].published_at, places: rows.length, seen: add(rows.map(seenOf)), clicks: add(rows.map(r => r.clicks)), answers: add(rows.map(r => r.answers)), extra: rows[0].extra }))
      .filter(t => t.seen || t.clicks || t.answers).sort((a, b) => (b.clicks ?? 0) + (b.answers ?? 0) - (a.clicks ?? 0) - (a.answers ?? 0) || (b.seen ?? 0) - (a.seen ?? 0)).slice(0, 6),
  };
}
/** The panel's block: everything together, and each origin alone. */
export type WhatsappPerformance = WhatsappPostsSummary & { byOrigin: { publication: WhatsappPostsSummary; routine: WhatsappPostsSummary }; byRoutine: RoutineResult[] };
/** The short version Max reads aloud. */
export const whatsappPostsForMax = (s: WhatsappPerformance) => ({
  postagens: s.posts, publicacoesAvulsas: s.publications, rotinas: s.routines, leiturasOuVisualizacoes: s.seen, cliquesNosBotoes: s.clicks, pessoasQueClicaram: s.clickers, voltaramDepois: s.returned, jaSaoContatos: s.identified, respostasDeListaOuPesquisa: s.answers, reacoes: s.reactions, respostas: s.replies,
  porLugar: s.places.slice(0, 10).map(p => ({ lugar: p.name, tipo: p.kind === 'channel' ? 'canal' : 'grupo', numero: p.number, postagens: p.posts, viram: p.seen, cliques: p.clicks, responderam: p.answers })),
  melhores: s.top.map(t => ({ titulo: t.title, data: t.date.slice(0, 10), viram: t.seen, cliques: t.clicks, responderam: t.answers })),
  porRotina: s.byRoutine.slice(0, 10).map(r => ({ rotina: r.name, ativa: r.active, postagens: r.posts, viram: r.seen, cliques: r.clicks, pessoasQueClicaram: r.clickers, voltaramDepois: r.returned, jaSaoContatos: r.identified, responderam: r.answers, maisEscolhidas: r.options, melhorLugar: r.bestPlace, storiesEStatus: r.stories, visualizacoesDosStories: r.storyViews })),
  aviso: 'null quer dizer que o WhatsApp não informou; não é zero. Só conta como leitura quem deixa a confirmação de leitura ligada.',
});
export type WhatsappPostResults = {
  places: { id: string; kind: 'status' | 'group' | 'channel'; name: string; number: string; audience: number | null; seen: number | null; clicks: number | null; clickers: number | null; reactions: number | null; replies: number | null; answers: number | null; hasLink: boolean }[];
  extra: WhatsappPostRow['extra']; options: { label: string; count: number }[]; people: { name: string; phone: string | null; choice: string; place: string; at: string }[]; leads: { id: string; name: string; at: string }[];
  /** Every browser that clicked, with its file in Visitantes. */
  visitors: { id: string; name: string; device: string; place: string; at: string; returned: boolean; contact: boolean }[];
};
