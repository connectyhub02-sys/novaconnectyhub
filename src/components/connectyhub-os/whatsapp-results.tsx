'use client';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { SocialShell } from '@/lib/social/policy';
import type { WhatsappPostResults } from '@/lib/social/whatsapp-posts-model';
import { SocialBrandMark } from './social-brand-marks';

const n = (v: number) => v.toLocaleString('pt-BR');
const short = (v: string) => new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const brand = { status: 'whatsapp_status', group: 'whatsapp_groups', channel: 'whatsapp_channel' } as const;
/** What the publication got in each Status, group and channel, and who answered. */
export function WhatsappResults({ shell, companyId, ids }: { shell: SocialShell; companyId: string; ids: string[] }) {
  const [all, setAll] = useState<WhatsappPostResults[] | null>(null), [failed, setFailed] = useState(false), key = ids.join(',');
  useEffect(() => {
    const stop = new AbortController();
    const read = () => Promise.all(key.split(',').filter(Boolean).slice(0, 6).map(async id => { const r = await fetch(`/api/dashboard/social/whatsapp-results?shell=${shell}&companyId=${encodeURIComponent(companyId)}&id=${id}`, { cache: 'no-store', signal: stop.signal }); if (!r.ok) throw Error(); return await r.json() as WhatsappPostResults; }))
      .then(v => { setAll(v); setFailed(false); }).catch(() => { if (!stop.signal.aborted) setFailed(true); });
    void read(); const timer = setInterval(() => { if (!document.hidden) void read(); }, 60000);
    return () => { stop.abort(); clearInterval(timer); };
  }, [shell, companyId, key]);
  if (failed && !all) return <p className="mt-4 text-sm text-amber-800">Não foi possível ler os resultados do WhatsApp agora.</p>;
  if (!all) return <p role="status" className="mt-4 flex items-center gap-2 text-sm text-slate-600"><Loader2 size={15} className="animate-spin"/>Lendo os resultados do WhatsApp…</p>;
  const places = all.flatMap((r, i) => r.places.map(p => ({ ...p, id: `${i}:${p.id}` })));
  if (!places.length) return <p className="mt-4 text-sm text-slate-600">Os resultados do WhatsApp aparecem aqui alguns minutos depois do envio.</p>;
  const people = all.flatMap(r => r.people), leads = all.flatMap(r => r.leads), visitors = all.flatMap(r => r.visitors), files = shell === 'admin' ? '/admin/whatsapp/atendimento/visitantes' : '/dashboard/atendimento/visitantes';
  const numbers = (p: typeof places[number]) => [
    p.seen !== null && `${n(p.seen)}${p.audience ? ` de ${n(p.audience)}` : ''} ${p.seen === 1 ? 'viu' : 'viram'}`,
    p.clicks !== null && `${n(p.clicks)} ${p.clicks === 1 ? 'clique' : 'cliques'}${p.clickers ? ` de ${n(p.clickers)} ${p.clickers === 1 ? 'pessoa' : 'pessoas'}` : ''}`,
    p.answers !== null && `${n(p.answers)} ${p.answers === 1 ? 'respondeu' : 'responderam'}`,
    p.reactions !== null && `${n(p.reactions)} ${p.reactions === 1 ? 'reação' : 'reações'}`, p.replies !== null && `${n(p.replies)} ${p.replies === 1 ? 'comentário' : 'comentários'}`,
  ].filter(Boolean).join(' · ');
  return <section className="mt-4 space-y-3 rounded-xl border border-slate-200 p-3 text-slate-900"><h3 className="flex items-center gap-2 text-sm font-semibold"><SocialBrandMark brand="whatsapp" size={18}/>Resultados no WhatsApp</h3>
    <ul className="divide-y divide-slate-100">{places.map(p => <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1.5 text-sm"><span className="flex min-w-0 items-center gap-2 sm:w-64"><SocialBrandMark brand={brand[p.kind]} size={16}/><span className="min-w-0"><span className="block truncate font-medium">{p.name}</span>{p.number && <span className="block truncate text-xs text-slate-500">{p.number}</span>}</span></span><span className="text-slate-700">{numbers(p) || 'Contando'}</span></li>)}</ul>
    {all.filter(r => r.options.length).map((r, i) => { const top = Math.max(1, ...r.options.map(o => o.count)); return <div key={i}><h4 className="mb-1 text-xs font-medium text-slate-500">{r.extra === 'poll' ? 'Pesquisa' : r.extra === 'list' ? 'Lista' : 'Botões'}</h4><ul className="space-y-1.5">{r.options.map(o => <li key={o.label} className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-2 text-sm"><span className="min-w-0"><span className="block truncate">{o.label}</span><span className="mt-0.5 block h-1.5 overflow-hidden rounded-sm bg-slate-100"><span className="block h-full rounded-sm bg-emerald-600" style={{ width: `${o.count / top * 100}%` }}/></span></span><b className="text-right tabular-nums">{n(o.count)}</b></li>)}</ul></div>; })}
    {people.length > 0 && <div><h4 className="mb-1 text-xs font-medium text-slate-500">Quem respondeu</h4><ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto">{people.map((p, i) => <li key={i} className="flex flex-wrap items-center gap-x-2 py-1 text-sm"><span className="font-medium">{p.name}</span>{p.phone && <a className="text-xs text-blue-700 underline" href={`https://wa.me/${p.phone}`} target="_blank" rel="noreferrer">+{p.phone}</a>}<span className="text-slate-700">{p.choice}</span><span className="ml-auto text-xs text-slate-500">{p.place} · {short(p.at)}</span></li>)}</ul></div>}
    {visitors.length > 0 && <div><h4 className="mb-1 text-xs font-medium text-slate-500">Quem clicou</h4><ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto">{visitors.map(v => <li key={`${v.id}:${v.at}`} className="flex flex-wrap items-center gap-x-2 py-1 text-sm"><a className="font-medium text-blue-700 underline" href={`${files}?v=${encodeURIComponent(v.id)}`}>{v.name}</a><span className="text-xs text-slate-600">{[v.device, v.place].filter(Boolean).join(' · ')}</span>{v.contact && <span className="ch-badge bg-rose-50 text-rose-700">Contato</span>}{v.returned && <span className="ch-badge bg-amber-50 text-amber-700">Voltou</span>}<span className="ml-auto text-xs text-slate-500">{short(v.at)}</span></li>)}</ul></div>}
    {leads.length > 0 && <div><h4 className="mb-1 text-xs font-medium text-slate-500">Contatos seus que clicaram</h4><p className="text-sm">{leads.map(l => l.name).join(', ')}</p></div>}
    <p className="text-xs text-slate-500">Conta quem deixa a confirmação de leitura ligada. No botão de link, quem ainda não é seu contato aparece como visitante, com o arquivo dele.</p>
  </section>;
}
