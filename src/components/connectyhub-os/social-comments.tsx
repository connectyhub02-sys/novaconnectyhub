'use client';
import { useCallback, useEffect, useState } from 'react';
import { Bot, Check, CheckCheck, CornerDownRight, EyeOff, ExternalLink, Loader2, MessageCircle, RefreshCw, Send, Settings2, Sparkles, TriangleAlert, Undo2 } from 'lucide-react';
import { commentReplyLimit, type CommentMode, type CommentNetwork, type CommentNetworkView, type CommentRow, type CommentsOverview } from '@/lib/social/comments-model';
import { socialProviderLabels, type SocialShell } from '@/lib/social/policy';
import { SocialBrandMark } from './social-brand-marks';

type Act = (action: string, body: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
const small = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const primary = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700 disabled:opacity-50';
const when = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const modes: { id: CommentMode; label: string; help: string }[] = [
  { id: 'off', label: 'Desligado', help: 'Só você responde.' },
  { id: 'approve', label: 'Com aprovação', help: 'O agente escreve e você confere antes de enviar.' },
  { id: 'auto', label: 'Automático', help: 'O agente escreve e envia sozinho.' },
];
const views = [{ id: 'waiting', label: 'A responder' }, { id: 'done', label: 'Respondidos' }, { id: 'skipped', label: 'Sem resposta' }] as const;
type View = typeof views[number]['id'];
const viewOf = (c: CommentRow): View => c.state === 'answered' ? 'done' : c.state === 'skipped' ? 'skipped' : 'waiting';

export function SocialComments({ companyId, shell }: { companyId: string; shell: SocialShell }) {
  const [data, setData] = useState<CommentsOverview | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState('');
  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const r = await fetch(`/api/dashboard/social/comments?shell=${shell}&companyId=${encodeURIComponent(companyId)}`, { cache: 'no-store', signal }), b = await r.json();
      if (!r.ok) throw Error(b.error); if (!signal?.aborted) { setData(b); setError(''); }
    } catch (e) { if (!signal?.aborted) setError(e instanceof Error ? e.message : 'Não foi possível abrir os comentários.'); }
  }, [companyId, shell]);
  useEffect(() => { const c = new AbortController(); const first = setTimeout(() => void load(c.signal), 0), timer = setInterval(() => { if (!document.hidden) void load(c.signal); }, 60000); return () => { c.abort(); clearTimeout(first); clearInterval(timer); }; }, [load]);
  const act: Act = async (action, body) => {
    setBusy(`${action}:${body.id ?? body.network}`); setError('');
    try {
      const r = await fetch('/api/dashboard/social/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shell, companyId, action, ...body }) }), b = await r.json();
      if (!r.ok) throw Error(b.error); if (b.networks) setData(b); return b;
    } catch (e) { if (action !== 'suggest') await load(); setError(e instanceof Error ? e.message : 'Não foi possível concluir.'); return null; }
    finally { setBusy(''); }
  };
  if (!data) return error ? <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p> : <p role="status" className="py-10 text-center text-sm text-slate-500">Abrindo os comentários…</p>;
  return <SocialCommentsView data={data} busy={busy} error={error} act={act} shell={shell}/>;
}

export function SocialCommentsView({ data, busy, error, act, shell }: { data: CommentsOverview; busy: string; error: string; act: Act; shell: SocialShell }) {
  const [chosen, setChosen] = useState<CommentNetwork | null>(null), [view, setView] = useState<View>('waiting'), [setup, setSetup] = useState(false);
  const net = data.networks.find(n => n.network === chosen) ?? data.networks[0];
  if (!net) return <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">Os comentários ainda aguardam a aprovação das redes.</p>;
  const name = socialProviderLabels[net.network], mine = data.comments.filter(c => c.network === net.network), shown = mine.filter(c => viewOf(c) === view);
  const waiting = (n: CommentNetwork) => data.comments.filter(c => c.network === n && viewOf(c) === 'waiting').length;
  return <section className="space-y-3 text-slate-900">
    <div className="flex flex-wrap items-center gap-2">
      {data.networks.map(n => <button key={n.network} type="button" aria-pressed={n.network === net.network} onClick={() => setChosen(n.network)} className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-medium ${n.network === net.network ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-600'}`}>
        <SocialBrandMark brand={n.network} size={18}/>{socialProviderLabels[n.network]}{waiting(n.network) > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-[11px] leading-[18px] text-white">{waiting(n.network)}</span>}</button>)}
      {net.status === 'ready' && data.canManage && <div className="ml-auto flex gap-2">
        <button type="button" className={small} disabled={Boolean(busy)} onClick={() => void act('sync', { network: net.network })}>{busy === `sync:${net.network}` ? <Loader2 size={15} className="animate-spin"/> : <RefreshCw size={15} className="text-blue-600"/>}Atualizar</button>
        <button type="button" className={small} aria-expanded={setup} onClick={() => setSetup(v => !v)}><Bot size={16} className={net.mode === 'off' ? 'text-slate-400' : 'text-emerald-600'}/>Agente: {modes.find(m => m.id === net.mode)!.label.toLowerCase()}</button>
      </div>}
    </div>
    {error && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {net.status !== 'ready' ? <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm"><SocialBrandMark brand={net.network}/><p className="min-w-0 flex-1">{net.status === 'connect' ? `Conecte o ${name} para ler e responder os comentários aqui.` : `Reconecte o ${name} e autorize a leitura e a resposta de comentários.`}</p>
      <a className={primary} href={shell === 'admin' ? '/admin/conexoes' : '/dashboard/integracoes#redes-sociais'}>{net.status === 'connect' ? 'Conectar' : 'Reconectar'}</a></div> : <>
      {setup && data.canManage && <AgentSetup key={`${net.network}:${net.mode}:${net.agentId}`} net={net} agents={data.agents} busy={busy} act={act} onDone={() => setSetup(false)}/>}
      {net.error && <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><TriangleAlert size={16} className="mt-0.5 shrink-0"/>{net.error}</p>}
      <div className="flex items-center gap-4 border-b border-slate-200" role="tablist" aria-label="Situação dos comentários">{views.map(v => <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)} className={`-mb-px min-h-10 border-b-2 text-[13px] font-medium ${view === v.id ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>{v.label} <span className="text-slate-400">{mine.filter(c => viewOf(c) === v.id).length}</span></button>)}
        <span className="ml-auto hidden text-xs text-slate-500 sm:block">{net.checkedAt ? `Atualizado ${when.format(new Date(net.checkedAt))} · ` : ''}{net.sentToday} de {net.dailyLimit} respostas hoje</span></div>
      {!shown.length ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500"><MessageCircle size={30} className="mx-auto mb-2 text-slate-300"/>{!net.checkedAt ? 'Toque em Atualizar para trazer os comentários recentes.' : view === 'waiting' ? 'Nenhum comentário esperando resposta.' : 'Nada por aqui ainda.'}</div>
        : <ul className="space-y-2">{shown.map(c => <Comment key={`${c.network}:${c.comment_id}`} comment={c} canManage={data.canManage} canSuggest={data.agents.length > 0} busy={busy} act={act}/>)}</ul>}
      <p className="text-xs text-slate-500">Mostra os 200 comentários mais recentes. A leitura guarda os dados por até 30 dias e sai junto quando você desconecta a rede.</p>
    </>}
  </section>;
}

function AgentSetup({ net, agents, busy, act, onDone }: { net: CommentNetworkView; agents: CommentsOverview['agents']; busy: string; act: Act; onDone: () => void }) {
  const [mode, setMode] = useState<CommentMode>(net.mode), [agentId, setAgentId] = useState(net.agentId ?? agents[0]?.id ?? ''), [instruction, setInstruction] = useState(net.instruction), [consent, setConsent] = useState(net.mode === 'auto');
  const name = socialProviderLabels[net.network];
  return <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
    <p className="flex items-center gap-2 font-semibold"><Settings2 size={16} className="text-violet-600"/>Quem responde no {name}</p>
    <div className="grid gap-2 sm:grid-cols-3">{modes.map(m => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)} className={`rounded-lg border p-2.5 text-left ${mode === m.id ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}><span className="flex items-center justify-between font-medium">{m.label}{mode === m.id && <Check size={15} className="text-blue-600"/>}</span><span className="text-xs text-slate-500">{m.help}</span></button>)}</div>
    {mode !== 'off' && (agents.length ? <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-[13px] font-medium">Agente<select className="mt-1 h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 font-normal" value={agentId} onChange={e => setAgentId(e.target.value)}>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <label className="block text-[13px] font-medium">Orientação (opcional)<input className="mt-1 h-10 w-full min-w-0 rounded-lg border border-slate-300 px-2 font-normal" maxLength={1000} value={instruction} onChange={e => setInstruction(e.target.value)} placeholder="Ex.: convide para seguir o perfil"/></label>
    </div> : <p className="text-amber-800">Ative um agente em Agentes para usar esta opção.</p>)}
    {mode === 'auto' && <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[13px]"><input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={consent} onChange={e => setConsent(e.target.checked)}/><span>Autorizo o agente a publicar respostas em nome da conta {net.account ? <b>{net.account}</b> : 'conectada'} no {name}, sem a minha revisão. Posso desligar quando quiser.</span></label>}
    {mode !== 'off' && <p className="text-xs text-slate-500">Vale para os comentários novos nas suas publicações, a partir de agora. O agente decide o que merece resposta, ignora propaganda e consome créditos a cada texto. Limite: {net.dailyLimit} respostas por dia.</p>}
    <div className="flex gap-2"><button type="button" className={primary} disabled={Boolean(busy) || (mode !== 'off' && !agentId) || (mode === 'auto' && !consent)} onClick={async () => { if (await act('settings', { network: net.network, mode, agentId, instruction, consent: mode === 'auto' && consent })) onDone(); }}>{busy.startsWith('settings') && <Loader2 size={14} className="animate-spin"/>}Salvar</button><button type="button" className={small} onClick={onDone}>Cancelar</button></div>
  </div>;
}

function Comment({ comment: c, canManage, canSuggest, busy, act }: { comment: CommentRow; canManage: boolean; canSuggest: boolean; busy: string; act: Act }) {
  const draft = c.state === 'draft' || c.state === 'failed';
  const [typed, setTyped] = useState<string | null>(null), text = typed ?? (draft ? c.reply_text ?? '' : null), id = c.comment_id, base = { network: c.network, id };
  const working = c.state === 'writing' || c.state === 'sending', editable = canManage && c.can_reply && ['open', 'draft', 'failed'].includes(c.state);
  const mark = (action: string) => busy === `${action}:${id}`;
  return <li className="rounded-xl border border-slate-200 bg-white p-3">
    <div className="flex flex-wrap items-baseline gap-x-2 text-[13px]"><b className="min-w-0 truncate">{c.author_name || 'Pessoa'}</b><span className="text-xs text-slate-500">{when.format(new Date(c.published_at))}{c.parent_id ? ' · em uma conversa' : ''}</span>
      {c.permalink && <a href={c.permalink} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex min-h-6 items-center gap-1 text-xs text-blue-700"><ExternalLink size={13}/>Ver na rede</a>}</div>
    {c.post_title && <p className="truncate text-xs text-slate-500">em {c.post_title}</p>}
    <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.text_content || 'Comentário sem texto.'}</p>
    {c.state === 'answered' && c.reply_text && <div className="mt-2 flex gap-2 rounded-lg bg-emerald-50 p-2.5 text-[13px] text-emerald-950"><CornerDownRight size={15} className="mt-0.5 shrink-0 text-emerald-600"/><div className="min-w-0"><p className="whitespace-pre-wrap break-words">{c.reply_text}</p><p className="mt-0.5 flex items-center gap-1 text-[11px] text-emerald-700"><CheckCheck size={12}/>{c.reply_by === 'agent' ? 'Agente' : c.reply_by === 'person' ? 'Pelo painel' : 'Direto na rede'}{c.replied_at ? ` · ${when.format(new Date(c.replied_at))}` : ''}</p></div></div>}
    {c.state === 'uncertain' && <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-[13px] text-amber-900">{c.note || 'A rede não confirmou o envio.'}{c.reply_text ? ` Texto: “${c.reply_text}”` : ''}</p>}
    {c.state !== 'uncertain' && c.note && <p className={`mt-1.5 text-xs ${c.state === 'failed' ? 'text-rose-700' : 'text-slate-500'}`}>{c.note}</p>}
    {working && <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500"><Loader2 size={13} className="animate-spin"/>{c.state === 'writing' ? 'O agente está escrevendo…' : 'Enviando…'}</p>}
    {!c.can_reply && c.state === 'open' && <p className="mt-1.5 text-xs text-slate-500">A rede não permite responder este comentário.</p>}
    {editable && text !== null && <label className="mt-2 block"><span className="sr-only">Resposta para {c.author_name}</span><textarea className="w-full rounded-lg border border-slate-300 p-2 text-sm" rows={3} maxLength={commentReplyLimit} value={text} onChange={e => setTyped(e.target.value)} placeholder="Escreva uma resposta pública"/></label>}
    {canManage && <div className="mt-2 flex flex-wrap gap-2">
      {editable && (text === null ? <button type="button" className={small} onClick={() => setTyped('')}><MessageCircle size={14} className="text-blue-600"/>Responder</button>
        : <button type="button" className={primary} disabled={Boolean(busy) || !text.trim()} onClick={async () => { if (await act('reply', { ...base, text })) setTyped(null); }}>{mark('reply') ? <Loader2 size={14} className="animate-spin"/> : <Send size={14}/>}{draft && typed === null ? 'Aprovar e enviar' : 'Enviar'}</button>)}
      {editable && canSuggest && <button type="button" className={small} disabled={Boolean(busy)} onClick={async () => { const b = await act('suggest', base); if (typeof b?.text === 'string') setTyped(b.text); }}>{mark('suggest') ? <Loader2 size={14} className="animate-spin"/> : <Sparkles size={14} className="text-violet-600"/>}Sugerir</button>}
      {['open', 'draft', 'failed', 'uncertain'].includes(c.state) && <button type="button" className={small} disabled={Boolean(busy)} onClick={() => void act('skip', base)}><EyeOff size={14} className="text-slate-400"/>{c.state === 'uncertain' ? 'Já conferi' : 'Ignorar'}</button>}
      {c.state === 'skipped' && <button type="button" className={small} disabled={Boolean(busy)} onClick={() => void act('reopen', base)}><Undo2 size={14} className="text-blue-600"/>Voltar para a fila</button>}
    </div>}
  </li>;
}
