'use client';
import { useCallback, useEffect, useState } from 'react';
import { BellRing, Check, Link2, MessagesSquare, Loader2, LockKeyhole, MousePointerClick, Play, Save, Send, TriangleAlert } from 'lucide-react';
import { commentLinkHelp, commentLinkModes, commentPromptLimits, commentPromptStyles, commentProtections, type CommentLinkMode, type CommentPromptConfig } from '@/lib/social/comment-prompt';
import type { CommentPromptView } from '@/lib/social/comment-prompt-view';
import { allCommentNetworks, commentNetworkNames, type AnyCommentNetwork } from '@/lib/social/comments-model';
import type { SocialShell } from '@/lib/social/policy';
import { SocialBrandMark } from './social-brand-marks';

const small = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const primary = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700 disabled:opacity-50';
const card = 'rounded-xl border border-slate-200 bg-white p-3', field = 'mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 font-normal', chip = (on: boolean) => `inline-flex min-h-8 items-center gap-1 rounded-full border px-3 text-[13px] font-medium ${on ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`;
const linkLabel = (mode: CommentLinkMode, network: AnyCommentNetwork) => mode === 'never' ? 'Sem link' : mode === 'interest' ? 'No comentário' : network === 'facebook' ? 'No Messenger' : 'No Direct';
type Tried = { answer: false; reason: string } | { answer: true; text: string; strange: boolean; direct: { text: string; label: string; url: string } | null; pending: string | null };

/** How the agent answers comments: the text the owner controls, the link of each network, and a test that publishes nothing. */
export function CommentPromptPanel({ shell, companyId, agentId }: { shell: SocialShell; companyId?: string; /** Fixed when opened from the agent itself. */ agentId?: string }) {
  const [view, setView] = useState<CommentPromptView | null>(null), [config, setConfig] = useState<CommentPromptConfig | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState<'save' | 'test' | 'load' | ''>('');
  const [network, setNetwork] = useState<AnyCommentNetwork>('instagram'), [comment, setComment] = useState('Quanto custa?'), [tried, setTried] = useState<Tried | null>(null), [done, setDone] = useState(false);
  const load = useCallback(async (agent?: string, signal?: AbortSignal) => {
    try {
      const q = new URLSearchParams({ shell, ...(companyId ? { companyId } : {}), ...(agent ? { agentId: agent } : {}) }), r = await fetch(`/api/dashboard/social/comments/prompt?${q}`, { cache: 'no-store', signal }), b = await r.json();
      if (!r.ok) throw Error(b.error); if (signal?.aborted) return; setView(b); setConfig(b.config); setError(''); setTried(null);
    } catch (e) { if (!signal?.aborted) setError(e instanceof Error ? e.message : 'Não foi possível abrir o prompt.'); }
  }, [companyId, shell]);
  useEffect(() => { const c = new AbortController(), t = setTimeout(() => void load(agentId, c.signal), 0); return () => { c.abort(); clearTimeout(t); }; }, [agentId, load]);
  const post = async (body: Record<string, unknown>) => { const r = await fetch('/api/dashboard/social/comments/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shell, companyId, agentId: view?.agentId, config, ...body }) }), b = await r.json(); if (!r.ok) throw Error(b.error); return b; };
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Não foi possível concluir.');
  if (!view || !config) return error ? <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p> : <p role="status" className="py-10 text-center text-sm text-slate-500">Abrindo o prompt dos comentários…</p>;
  if (!view.agentId) return <p className={`${card} text-center text-sm text-slate-600`}>Crie um agente em Agentes para escrever como ele responde os comentários.</p>;

  const changed = JSON.stringify(config) !== JSON.stringify(view.config), locked = !view.canManage, mine = config.networks[network], now = view.networks.find(n => n.network === network)!, anyLink = allCommentNetworks.some(n => config.networks[n].link !== 'never'), anyDirect = allCommentNetworks.some(n => config.networks[n].link === 'direct');
  const change = (patch: Partial<CommentPromptConfig>) => { setConfig({ ...config, ...patch }); setDone(false); };
  const here = (patch: Partial<typeof mine>) => change({ networks: { ...config.networks, [network]: { ...mine, ...patch } } });
  const save = async () => { setBusy('save'); setError(''); try { const b = await post({ action: 'save' }); setView(b); setConfig(b.config); setDone(true); } catch (e) { fail(e); } finally { setBusy(''); } };
  const test = async () => { setBusy('test'); setError(''); setTried(null); try { setTried(await post({ action: 'test', network, comment })); } catch (e) { fail(e); } finally { setBusy(''); } };
  const pick = async (id: string) => { if (changed && !window.confirm('Trocar de agente sem salvar o que você mudou?')) return; setBusy('load'); await load(id); setBusy(''); };

  return <div className="space-y-3 text-sm text-slate-900">
    <div className="flex flex-wrap items-center gap-2">
      {!agentId && view.agents.length > 1 ? <label className="flex min-w-0 items-center gap-2 text-[13px] font-medium">Agente<select className="h-9 min-w-0 max-w-44 rounded-lg border border-slate-300 bg-white px-2 font-normal" value={view.agentId} disabled={Boolean(busy)} onChange={e => void pick(e.target.value)}>{view.agents.map(a => <option key={a.id} value={a.id}>{a.name}{a.on ? '' : ' (desligado)'}</option>)}</select></label>
        : <p className="min-w-0 flex-1 truncate text-[13px] text-slate-600">{view.networks.some(n => n.mode !== 'off') ? <>Responde em: {view.networks.filter(n => n.mode !== 'off').map(n => commentNetworkNames[n.network]).join(', ')}.</> : 'Este agente ainda não responde comentários. Ligue em Redes sociais, Comentários.'}</p>}
      {!locked && <div className="ml-auto flex items-center gap-2"><span role="status" className={`text-xs font-medium ${changed ? 'text-amber-700' : 'text-emerald-700'}`}>{changed ? 'Não salvo' : done ? 'Salvo' : ''}</span><button type="button" className={primary} disabled={Boolean(busy) || (!changed && view.saved)} onClick={() => void save()}>{busy === 'save' ? <Loader2 size={15} className="animate-spin"/> : <Save size={15}/>}Salvar</button></div>}
    </div>
    {error && <p role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900"><TriangleAlert size={16} className="mt-0.5 shrink-0"/>{error}</p>}
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <div className="contents lg:block lg:space-y-3">
        <section className={card} aria-label="Prompt dos comentários">
          <h3 className="font-semibold">Prompt dos comentários</h3>
          <p className="text-xs text-slate-500">Comece de um modelo e mude o que quiser.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">{commentPromptStyles.map(s => <button key={s.id} type="button" className={chip(config.prompt === s.prompt)} aria-pressed={config.prompt === s.prompt} disabled={locked} onClick={() => { if (commentPromptStyles.some(x => x.prompt === config.prompt) || window.confirm('Trocar o seu texto por este modelo?')) change({ prompt: s.prompt, useAgent: s.useAgent }); }}>{s.label}</button>)}</div>
          <textarea aria-label="Como o agente deve responder" className={`${field} mt-2 min-h-52 resize-y py-2 leading-5`} maxLength={commentPromptLimits.prompt} readOnly={locked} value={config.prompt} onChange={e => change({ prompt: e.target.value })}/>
          <div className="mt-1 flex flex-wrap items-start justify-between gap-2"><label className="flex min-w-0 flex-1 basis-56 items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={config.useAgent} disabled={locked} onChange={e => change({ useAgent: e.target.checked })}/><span>Seguir também o prompt principal do agente<span className="block text-xs text-slate-500">As informações e o catálogo da empresa valem sempre.</span></span></label><span className="text-xs text-slate-500">{config.prompt.length.toLocaleString('pt-BR')} de 4.000</span></div>
        </section>
        <section className={`${card} order-last bg-slate-50`} aria-label="Proteções fixas"><h3 className="flex items-center gap-1.5 text-[13px] font-semibold"><LockKeyhole size={14} className="text-emerald-700"/>Sempre valem</h3><ul className="mt-1.5 space-y-1 text-xs text-slate-600">{commentProtections.map(p => <li key={p} className="flex gap-1.5"><Check size={13} className="mt-0.5 shrink-0 text-emerald-600"/>{p}</li>)}</ul></section>
      </div>
      <div className="space-y-3">
        <section className={card} aria-label="Em cada rede">
          <h3 className="font-semibold">Em cada rede</h3>
          <div className="mt-2 grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Rede">{view.networks.map(({ network: n }) => <button key={n} type="button" role="tab" aria-selected={n === network} aria-label={commentNetworkNames[n]} onClick={() => { setNetwork(n); setTried(null); }} className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium ${n === network ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}><SocialBrandMark brand={n} size={18}/><span className="hidden truncate xl:inline">{commentNetworkNames[n]}</span></button>)}</div>
          <label className="mt-3 block text-[13px] font-medium">Só no {commentNetworkNames[network]} (opcional)<textarea className={`${field} min-h-16 resize-y py-2 text-sm`} maxLength={commentPromptLimits.note} readOnly={locked} value={mine.note} placeholder="Ex.: fale de um jeito mais descontraído" onChange={e => here({ note: e.target.value })}/></label>
          <p className="mt-2 text-[13px] font-medium">Link para quem mostrar interesse</p>
          <div className="mt-1 flex flex-wrap gap-1.5">{commentLinkModes[network].map(m => <button key={m} type="button" className={chip(mine.link === m)} aria-pressed={mine.link === m} disabled={locked || (m === 'direct' && Boolean(now.directReason))} onClick={() => here({ link: m })}>{linkLabel(m, network)}</button>)}</div>
          <p className="mt-1.5 text-xs text-slate-500">{commentLinkHelp[network]}{now.directReason ? ` ${now.directReason}` : ''}</p>
          {now.clicks > 0 && <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-700"><MousePointerClick size={13} className="text-blue-600"/>{now.clicks.toLocaleString('pt-BR')} {now.clicks === 1 ? 'clique' : 'cliques'} no link desta rede</p>}
          {anyLink && <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            <p className="flex items-center gap-1.5 text-[13px] font-medium"><Link2 size={14} className="text-blue-600"/>O link, igual em todas as redes</p>
            {view.links.length > 0 && !locked && <div className="flex flex-wrap gap-1.5">{view.links.map(l => <button key={l.url} type="button" className={chip(config.link.url === l.url)} onClick={() => change({ link: l })}>{l.label}</button>)}</div>}
            <div className="grid gap-2 sm:grid-cols-[9rem_1fr]"><label className="block text-xs text-slate-600">Nome<input className={`${field} h-9 text-sm`} maxLength={commentPromptLimits.label} readOnly={locked} value={config.link.label} placeholder="Ver catálogo" onChange={e => change({ link: { ...config.link, label: e.target.value } })}/></label><label className="block text-xs text-slate-600">Endereço<input className={`${field} h-9 text-sm`} type="url" inputMode="url" maxLength={2048} readOnly={locked} value={config.link.url} placeholder="https://" onChange={e => change({ link: { ...config.link, url: e.target.value } })}/></label></div>
            {anyDirect && <label className="block text-xs text-slate-600">Mensagem no privado, com o link em um botão<textarea className={`${field} min-h-16 resize-y py-2 text-sm`} maxLength={commentPromptLimits.direct} readOnly={locked} value={config.directText} onChange={e => change({ directText: e.target.value })}/></label>}
          </div>}
        </section>
        <section className={card} aria-label="Quando o comentário não basta">
          <h3 className="font-semibold">Quando o comentário não basta</h3>
          <p className="text-xs text-slate-500">O agente resolve na hora o que já sabe. O resto ele não deixa parado.</p>
          <label className="mt-2 flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={config.care.talk} disabled={locked} onChange={e => change({ care: { ...config.care, talk: e.target.checked } })}/><span><span className="flex items-center gap-1.5 font-medium"><MessagesSquare size={14} className="shrink-0 text-blue-600"/>Chamar a pessoa para conversar</span>
            <span className="block text-xs text-slate-500">{view.care.direct[network] ? `No ${commentNetworkNames[network]}, ${network === 'facebook' ? 'pelo Messenger' : 'pelo Direct'}.` : view.care.whatsapp ? `No ${commentNetworkNames[network]}, com o WhatsApp deste agente na resposta: ${view.care.whatsapp}.` : `No ${commentNetworkNames[network]}, ainda não dá: conecte um WhatsApp a este agente${network === 'instagram' || network === 'facebook' ? ' ou ligue o atendimento no privado' : ''}.`}</span></span></label>
          <label className="mt-2 flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={config.care.warn} disabled={locked} onChange={e => change({ care: { ...config.care, warn: e.target.checked } })}/><span><span className="flex items-center gap-1.5 font-medium"><BellRing size={14} className="shrink-0 text-amber-600"/>Avisar o responsável do que foi prometido</span>
            <span className="block text-xs text-slate-500">{view.care.responsible.length ? `Pelo WhatsApp: ${view.care.responsible.join('; ')}.` : 'Nenhum responsável cadastrado neste agente. Por enquanto, a pendência só aparece na Caixa de entrada.'}</span></span></label>
        </section>
        {!locked && <section className={card} aria-label="Testar">
          <h3 className="font-semibold">Testar no {commentNetworkNames[network]}</h3>
          <p className="text-xs text-slate-500">Usa o texto que está na tela. Nada é publicado, mas a resposta consome créditos.</p>
          <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); void test(); }}><input aria-label="Comentário de exemplo" className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5" maxLength={1000} value={comment} onChange={e => setComment(e.target.value)}/><button type="submit" className={small} disabled={Boolean(busy) || !comment.trim()}>{busy === 'test' ? <Loader2 size={15} className="animate-spin"/> : <Play size={15} className="text-emerald-600"/>}Testar</button></form>
          <div aria-live="polite">{tried && (tried.answer ? <div className="mt-2 space-y-2"><div className="rounded-lg bg-slate-100 p-2.5"><p className="text-xs font-medium text-slate-500">Resposta no comentário</p><p className="whitespace-pre-wrap break-words">{tried.text}</p></div>
            {tried.direct && <div className="rounded-lg bg-blue-50 p-2.5"><p className="flex items-center gap-1 text-xs font-medium text-blue-800"><Send size={12}/>Também iria no privado</p><p className="whitespace-pre-wrap break-words">{tried.direct.text}</p>{tried.direct.label && <span className="mt-1.5 inline-block rounded-md border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-700">{tried.direct.label}</span>}</div>}
            {tried.pending && <div className="rounded-lg bg-amber-50 p-2.5"><p className="flex items-center gap-1 text-xs font-medium text-amber-800"><BellRing size={12}/>{config.care.warn && view.care.responsible.length ? 'O responsável seria avisado' : 'Ficaria como pendência'}</p><p className="break-words">{tried.pending}</p></div>}
            {tried.strange && <p className="text-xs text-amber-800">A resposta tem um link que não é o seu. Na rede, ela esperaria a sua aprovação.</p>}</div>
            : <p className="mt-2 rounded-lg bg-slate-100 p-2.5 text-slate-700">O agente não responderia: {tried.reason}</p>)}</div>
        </section>}
      </div>
    </div>
  </div>;
}
