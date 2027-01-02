import { commentNetworkNames, type AnyCommentNetwork, type MetaCommentNetwork } from './comments-model';

/** What the comments and the private messages of Instagram and Facebook brought in one period. Only what was recorded. */
export type CommentNetworkResult = { network: AnyCommentNetwork; received: number; agent: number; person: number };
export type CommentAutomationResult = { id: string; name: string; network: MetaCommentNetwork; active: boolean; sent: number; replied: number; clicks: number; clickers: number };
export type DirectResult = { network: MetaCommentNetwork; talks: number; answered: number; agent: number; person: number };
export type CommentPerformance = { networks: CommentNetworkResult[]; automations: CommentAutomationResult[]; direct: DirectResult[]; followUps: { sent: number; replied: number }; doubts: number };

/** The same totals for the screen and for Max, with one network or all. */
export function commentTotals(p: CommentPerformance, network?: string) {
  const pick = <T extends { network: string }>(rows: T[]) => network ? rows.filter(r => r.network === network) : rows;
  const sum = <T,>(rows: T[], value: (r: T) => number) => rows.reduce((a, r) => a + value(r), 0);
  const comments = pick(p.networks), rules = pick(p.automations), direct = pick(p.direct);
  return { received: sum(comments, r => r.received), answered: sum(comments, r => r.agent + r.person), sent: sum(rules, r => r.sent), replied: sum(rules, r => r.replied), clicks: sum(rules, r => r.clicks), clickers: sum(rules, r => r.clickers), talks: sum(direct, r => r.talks), attended: sum(direct, r => r.answered) };
}
export function commentsForMax(p: CommentPerformance) {
  const t = commentTotals(p);
  return { comentariosRecebidos: t.received, respondidos: t.answered, mensagensNoDirectPorComentario: t.sent, pessoasQueResponderamNoDirect: t.replied, cliquesNoBotao: t.clicks, pessoasQueClicaram: t.clickers, conversasNoDirect: t.talks, conversasAtendidas: t.attended, comentariosEmDuvida: p.doubts, retomadas: p.followUps,
    porRede: p.networks.map(n => ({ rede: commentNetworkNames[n.network], recebidos: n.received, pelaIA: n.agent, pelaEquipe: n.person })),
    automacoes: p.automations.map(a => ({ nome: a.name, rede: commentNetworkNames[a.network], ligada: a.active, enviadas: a.sent, responderam: a.replied, cliques: a.clicks })),
    aviso: 'YouTube, Threads e TikTok guardam só os últimos 30 dias de comentários. Cliques contam desde 01/01/2027.' };
}
