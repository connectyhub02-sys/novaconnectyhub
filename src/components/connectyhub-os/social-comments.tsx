'use client';
import { useCallback, useEffect, useState } from 'react';
import { BellRing, Check, CheckCheck, CornerDownRight, Eye, EyeOff, ExternalLink, Heart, Loader2, MessageCircle, Power, RefreshCw, RotateCcw, Send, Settings2, Sparkles, TriangleAlert, Undo2 } from 'lucide-react';
import { commentNetworkNames, commentReplyLimit, isMetaCommentNetwork, type AnyCommentNetwork, type CommentMode, type CommentNetworkView, type CommentRow, type CommentsOverview, type MetaCommentNetwork } from '@/lib/social/comments-model';
import type { SocialShell } from '@/lib/social/policy';
import { CommentPromptPanel } from './comment-prompt-panel';
import { CommentRulesTab } from './comment-rules-tab';
import { DirectFollowUp } from './direct-follow-up';
import { MetaPublishedPosts } from './meta-inbox-content';
import { SocialBrandMark } from './social-brand-marks';
import { SocialSendAuthorization } from './social-send-authorization';

type Act = (action: string, body: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
const small = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const primary = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700 disabled:opacity-50';
const when = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const modes: { id: CommentMode; label: string; help: string }[] = [
  { id: 'off', label: 'Desligado', help: 'Só você responde.' },
  { id: 'approve', label: 'Com aprovação', help: 'O agente escreve e você confere antes de enviar.' },
  { id: 'auto', label: 'Automático', help: 'O agente escreve e envia sozinho.' },
];
const views = [{ id: 'waiting', label: 'A responder' }, { id: 'promised', label: 'Prometidos' }, { id: 'done', label: 'Respondidos' }, { id: 'skipped', label: 'Sem resposta' }] as const;
type View = typeof views[number]['id'];
const tabs = [{ id: 'inbox', label: 'Caixa de entrada', short: 'Caixa' }, { id: 'auto', label: 'Resposta automática', short: 'Respostas' }, { id: 'rules', label: 'Comentário com automação', short: 'Automação' }, { id: 'direct', label: 'Direct', short: 'Direct' }] as const;
type Tab = typeof tabs[number]['id'];
const viewOf = (c: CommentRow): View => c.state === 'answered' ? c.promise ? 'promised' : 'done' : c.state === 'skipped' ? 'skipped' : 'waiting';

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
  const authorizeMeta = async (network: MetaCommentNetwork) => {
    setBusy(`authorize:${network}`); setError('');
    try {
      const channel = `${network}_comments`, r = await fetch('/api/dashboard/integrations/meta/live-dispatch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ companyId, channels: { [channel]: true }, appLiveModeConfirmed: true }) }), b = await r.json(), state = b.activation?.channels?.[channel];
      if (!r.ok || state?.status !== 'ready') throw Error(b.error ?? state?.detail ?? 'Confira as permissões da rede.');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível autorizar.'); } finally { setBusy(''); }
  };
  return <SocialCommentsView data={data} busy={busy} error={error} act={act} shell={shell} companyId={companyId} authorizeMeta={authorizeMeta}/>;
}

export function SocialCommentsView({ data, busy, error, act, shell, companyId, authorizeMeta }: { data: CommentsOverview; busy: string; error: string; act: Act; shell: SocialShell; companyId: string; authorizeMeta: (n: MetaCommentNetwork) => Promise<void> }) {
  const [tab, setTab] = useState<Tab>(() => tabs.find(t => typeof window !== 'undefined' && window.location.hash === `#${t.id}`)?.id ?? 'inbox');
  const authorize = (n: MetaCommentNetwork) => <div className="flex flex-wrap items-center gap-3 rounded-lg bg-amber-50 p-3 text-[13px] text-amber-900"><p className="min-w-0 flex-1 basis-52">Falta autorizar o painel a enviar respostas pelo {commentNetworkNames[n]}.</p><SocialSendAuthorization channels={[`${n}_comments`]} busy={busy === `authorize:${n}`} onConfirm={() => authorizeMeta(n)}/></div>;
  return <section className="space-y-3 text-slate-900">
    <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 sm:inline-grid" role="tablist" aria-label="Comentários">{tabs.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`min-h-9 rounded-lg px-2 text-[13px] font-medium sm:px-4 ${tab === t.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'}`}><span className="sm:hidden">{t.short}</span><span className="hidden sm:inline">{t.label}</span></button>)}</div>
    {error && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {tab === 'inbox' ? <Inbox data={data} busy={busy} act={act}/> : tab === 'auto' ? <AutoTab data={data} busy={busy} act={act} shell={shell} companyId={companyId} authorize={authorize}/> : tab === 'direct' ? <DirectFollowUp companyId={companyId} agents={data.agents} canManage={data.canManage}/> : <CommentRulesTab data={data} busy={busy} act={act} shell={shell} companyId={companyId} authorize={authorize}/>}
  </section>;
}

function Inbox({ data, busy, act }: { data: CommentsOverview; busy: string; act: Act }) {
  const [chosen, setChosen] = useState<AnyCommentNetwork | 'all'>('all'), [view, setView] = useState<View>('waiting'), [byPost, setByPost] = useState(false);
  const networks = data.networks.filter(n => n.status === 'ready'), net = networks.find(n => n.network === chosen), mine = data.comments.filter(c => !net || c.network === net.network), shown = mine.filter(c => viewOf(c) === view);
  const waiting = (n?: AnyCommentNetwork) => data.comments.filter(c => (!n || c.network === n) && ['waiting', 'promised'].includes(viewOf(c))).length, read = networks.filter(n => !isMetaCommentNetwork(n.network) && (!net || n === net)), problems = networks.filter(n => n.error && (!net || n === net));
  const chip = (id: AnyCommentNetwork | 'all', label: string, mark: React.ReactNode, n: number) => <button key={id} type="button" aria-pressed={(net?.network ?? 'all') === id} aria-label={label} onClick={() => { setChosen(id); setByPost(false); }} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-medium sm:px-3 ${(net?.network ?? 'all') === id ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-600'}`}>{mark}<span className={id === 'all' ? '' : 'hidden sm:inline'}>{label}</span>{n > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-[11px] leading-[18px] text-white">{n}</span>}</button>;
  if (!networks.length) return <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">Conecte uma rede em Contas conectadas para receber os comentários aqui.</p>;
  return <>
    <div className="flex flex-wrap items-center gap-1.5">{chip('all', 'Todas', null, waiting())}{networks.map(n => chip(n.network, commentNetworkNames[n.network], <SocialBrandMark brand={n.network} size={18}/>, waiting(n.network)))}
      <div className="ml-auto flex gap-1.5">{net && isMetaCommentNetwork(net.network) && <button type="button" className={small} aria-pressed={byPost} onClick={() => setByPost(v => !v)}>{byPost ? 'Ver a lista' : 'Por publicação'}</button>}
        {read.length > 0 && data.canManage && <button type="button" className={small} disabled={Boolean(busy)} onClick={async () => { for (const n of read) if (!await act('sync', { network: n.network })) break; }}>{busy.startsWith('sync') ? <Loader2 size={15} className="animate-spin"/> : <RefreshCw size={15} className="text-blue-600"/>}<span className="sr-only sm:not-sr-only">Atualizar</span></button>}</div>
    </div>
    {problems.map(n => <p key={n.network} className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><TriangleAlert size={16} className="mt-0.5 shrink-0"/>{commentNetworkNames[n.network]}: {n.error}</p>)}
    {byPost ? <MetaPublishedPosts/> : <>
      <div className="flex items-center gap-4 overflow-x-auto overflow-y-hidden border-b border-slate-200" role="tablist" aria-label="Situação dos comentários">{views.map(v => <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)} className={`-mb-px min-h-10 shrink-0 whitespace-nowrap border-b-2 text-[13px] font-medium ${view === v.id ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>{v.label} <span className="text-slate-400">{mine.filter(c => viewOf(c) === v.id).length}</span></button>)}</div>
      {!shown.length ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500"><MessageCircle size={30} className="mx-auto mb-2 text-slate-300"/>{view === 'waiting' ? 'Nenhum comentário esperando resposta.' : view === 'promised' ? 'Nenhuma promessa em aberto. O que o agente combinar e depender de você aparece aqui.' : 'Nada por aqui ainda.'}</div>
        : <ul className="space-y-2">{shown.map(c => <Comment key={`${c.network}:${c.comment_id}`} comment={c} canManage={data.canManage} canSuggest={data.agents.length > 0} canStop={data.networks.some(n => n.network === c.network && n.mode !== 'off') && Boolean(c.post_id) && !data.off.some(o => o.network === c.network && o.postId === c.post_id)} busy={busy} act={act}/>)}</ul>}
      <p className="text-xs text-slate-500">Instagram e Facebook: últimos 90 dias. YouTube, Threads e TikTok: últimos 30 dias. Até 200 comentários por rede.</p>
    </>}
  </>;
}

function AutoTab({ data, busy, act, shell, companyId, authorize }: { data: CommentsOverview; busy: string; act: Act; shell: SocialShell; companyId: string; authorize: (n: MetaCommentNetwork) => React.ReactNode }) {
  const [open, setOpen] = useState<AnyCommentNetwork | null>(null), [part, setPart] = useState<'who' | 'prompt'>('who'), [seen, setSeen] = useState(false);
  const parts = <div className="flex gap-4 border-b border-slate-200" role="tablist" aria-label="Resposta automática">{([['who', 'Quem responde'], ['prompt', 'Prompt e links']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={part === id} onClick={() => { setPart(id); if (id === 'prompt') setSeen(true); }} className={`-mb-px min-h-9 border-b-2 text-[13px] font-medium ${part === id ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>{label}</button>)}</div>;
  return <div className="space-y-3">{parts}{seen && <div hidden={part !== 'prompt'}><CommentPromptPanel shell={shell} companyId={companyId}/></div>}<div hidden={part !== 'who'} className="space-y-2">
    <p className="text-[13px] text-slate-600">O agente responde os comentários novos da rede inteira. Ao publicar, você pode mudar isso só naquele vídeo.</p>
    {data.networks.map(net => { const name = commentNetworkNames[net.network], mode = modes.find(m => m.id === net.mode)!; return <div key={net.network} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><SocialBrandMark brand={net.network} size={24}/><div className="min-w-0 flex-1"><p className="font-medium">{name}</p><p className="truncate text-xs text-slate-500">{net.status !== 'ready' ? net.reason ?? (net.status === 'connect' ? 'Ainda não conectado.' : 'Falta autorizar os comentários.') : net.mode === 'off' ? 'Só você responde.' : `${data.agents.find(a => a.id === net.agentId)?.name ?? 'Agente pausado'}${net.dailyLimit ? ` · ${net.sentToday} de ${net.dailyLimit} respostas hoje` : ''}`}</p></div>
        <span className={`rounded-full px-2.5 text-xs font-medium leading-6 ${net.mode === 'auto' ? 'bg-emerald-50 text-emerald-700' : net.mode === 'approve' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>{mode.label}</span>
        {net.status !== 'ready' ? <a className={small} href={shell === 'admin' ? '/admin/conexoes' : '/dashboard/integracoes#redes-sociais'}>{net.status === 'connect' ? 'Conectar' : 'Reconectar'}</a> : data.canManage && <button type="button" className={small} aria-label={`Mudar ${name}`} aria-expanded={open === net.network} onClick={() => setOpen(v => v === net.network ? null : net.network)}><Settings2 size={15} className="text-violet-600"/><span className="hidden sm:inline">Mudar</span></button>}</div>
      {open === net.network && net.status === 'ready' && <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">{net.canSend === false && isMetaCommentNetwork(net.network) && authorize(net.network)}<AgentSetup key={`${net.network}:${net.mode}:${net.agentId}`} net={net} agents={data.agents} busy={busy} act={act} onDone={() => setOpen(null)}/></div>}
    </div>; })}
    {data.off.length > 0 && <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm"><p className="font-medium">Publicações sem resposta automática</p><ul className="divide-y divide-slate-100">{data.off.map(o => <li key={`${o.network}:${o.postId}`} className="flex items-center gap-2 py-1.5"><SocialBrandMark brand={o.network} size={18}/><span className="min-w-0 flex-1 truncate text-[13px]">{o.title || 'Publicação'}</span>{data.canManage && <button type="button" className={small} disabled={Boolean(busy)} onClick={() => void act('post-on', { network: o.network, postId: o.postId })}><RotateCcw size={14} className="text-blue-600"/>Religar</button>}</li>)}</ul></div>}
  </div></div>;
}

function AgentSetup({ net, agents, busy, act, onDone }: { net: CommentNetworkView; agents: CommentsOverview['agents']; busy: string; act: Act; onDone: () => void }) {
  const [mode, setMode] = useState<CommentMode>(net.mode), [agentId, setAgentId] = useState(net.agentId ?? agents[0]?.id ?? ''), [consent, setConsent] = useState(net.mode === 'auto');
  const name = commentNetworkNames[net.network], blocked = mode !== 'off' && net.canSend === false;
  return <div className="space-y-3 text-sm">
    <div className="grid gap-2 sm:grid-cols-3">{modes.map(m => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)} className={`rounded-lg border p-2.5 text-left ${mode === m.id ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}><span className="flex items-center justify-between font-medium">{m.label}{mode === m.id && <Check size={15} className="text-blue-600"/>}</span><span className="text-xs text-slate-500">{m.help}</span></button>)}</div>
    {mode !== 'off' && (agents.length ? <div className="grid items-end gap-3 sm:grid-cols-2">
      <label className="block text-[13px] font-medium">Agente<select className="mt-1 h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 font-normal" value={agentId} onChange={e => setAgentId(e.target.value)}>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <p className="pb-1 text-xs text-slate-500">O jeito de responder e os links ficam em <b>Prompt e links</b>.</p>
    </div> : <p className="text-amber-800">Ative um agente em Agentes para usar esta opção.</p>)}
    {mode === 'auto' && <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[13px]"><input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={consent} onChange={e => setConsent(e.target.checked)}/><span>Autorizo o agente a publicar respostas em nome da conta {net.account ? <b>{net.account}</b> : 'conectada'} no {name}, sem a minha revisão. Posso desligar quando quiser.</span></label>}
    {mode !== 'off' && <p className="text-xs text-slate-500">Vale para os comentários novos nas suas publicações, a partir de agora. {net.dailyLimit ? `O agente decide o que merece resposta e ignora propaganda. Limite: ${net.dailyLimit} respostas por dia. ` : ''}Cada resposta escrita pelo agente consome créditos.</p>}
    <div className="flex gap-2"><button type="button" className={primary} disabled={Boolean(busy) || blocked || (mode !== 'off' && !agentId) || (mode === 'auto' && !consent)} onClick={async () => { if (await act('settings', { network: net.network, mode, agentId, instruction: net.instruction, consent: mode === 'auto' && consent })) onDone(); }}>{busy.startsWith('settings') && <Loader2 size={14} className="animate-spin"/>}Salvar</button><button type="button" className={small} onClick={onDone}>Cancelar</button></div>
  </div>;
}

function Comment({ comment: c, canManage, canSuggest, canStop, busy, act }: { comment: CommentRow; canManage: boolean; canSuggest: boolean; canStop: boolean; busy: string; act: Act }) {
  const draft = c.state === 'draft' || c.state === 'failed', promised = c.state === 'answered' && Boolean(c.promise);
  const [typed, setTyped] = useState<string | null>(null), text = typed ?? (draft ? c.reply_text ?? '' : null), id = c.comment_id, base = { network: c.network, id };
  const working = c.state === 'writing' || c.state === 'sending', editable = canManage && c.can_reply && (promised || ['open', 'draft', 'failed'].includes(c.state)) && !(c.private && c.state === 'failed');
  const [requestId] = useState(() => crypto.randomUUID()), mark = (action: string) => busy === `${action}:${id}`;
  return <li className="rounded-xl border border-slate-200 bg-white p-3">
    <div className="flex flex-wrap items-center gap-x-2 text-[13px]"><SocialBrandMark brand={c.network} size={17}/><b className="min-w-0 truncate">{c.author_name || 'Pessoa'}</b><span className="text-xs text-slate-500">{when.format(new Date(c.published_at))}{c.parent_id ? ' · em uma conversa' : ''}</span>
      {c.permalink && <a href={c.permalink} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex min-h-6 items-center gap-1 text-xs text-blue-700"><ExternalLink size={13}/>Ver na rede</a>}</div>
    {(c.post_title || canStop) && <div className="flex items-center gap-2 text-xs text-slate-500"><p className="min-w-0 flex-1 truncate">{c.post_title && `em ${c.post_title}`}</p>
      {canManage && canStop && <button type="button" className="inline-flex min-h-7 shrink-0 items-center gap-1 text-slate-600 hover:text-rose-700 disabled:opacity-50" disabled={Boolean(busy)} title="O agente deixa de responder os comentários desta publicação" onClick={() => void act('post-off', { ...base, postId: c.post_id, title: c.post_title })}><Power size={13}/>Desligar neste post</button>}</div>}
    <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.text_content || 'Comentário sem texto.'}</p>
    {c.direct_text && <p className="mt-2 rounded-lg bg-blue-50 p-2.5 text-[13px] text-blue-950"><b className="font-medium">Enviado no direct:</b> {c.direct_text}</p>}
    {c.private && <p className="mt-1.5 text-xs font-medium text-blue-700">Esta mensagem vai no direct da pessoa.</p>}
    {c.state === 'answered' && c.reply_text && <div className="mt-2 flex gap-2 rounded-lg bg-emerald-50 p-2.5 text-[13px] text-emerald-950"><CornerDownRight size={15} className="mt-0.5 shrink-0 text-emerald-600"/><div className="min-w-0"><p className="whitespace-pre-wrap break-words">{c.reply_text}</p><p className="mt-0.5 flex items-center gap-1 text-[11px] text-emerald-700"><CheckCheck size={12}/>{c.reply_by === 'agent' ? 'Agente' : c.reply_by === 'person' ? 'Pelo painel' : 'Direto na rede'}{c.replied_at ? ` · ${when.format(new Date(c.replied_at))}` : ''}</p></div></div>}
    {c.promise && <div className="mt-2 flex gap-2 rounded-lg bg-amber-50 p-2.5 text-[13px] text-amber-950"><BellRing size={15} className="mt-0.5 shrink-0 text-amber-600"/><div className="min-w-0"><p className="break-words"><b className="font-medium">Combinado:</b> {c.promise.text}</p><p className="mt-0.5 text-[11px] text-amber-800">{[c.promise.via === 'direct' ? 'Pessoa chamada no privado' : c.promise.via === 'whatsapp' ? 'Pessoa convidada para o WhatsApp' : '', c.promise.notice === 'sent' ? 'Responsável avisado' : c.promise.notice === 'none' ? 'Ninguém foi avisado: veja o responsável no agente' : c.promise.notice === 'failed' ? 'O aviso ao responsável não saiu' : 'Aviso a caminho'].filter(Boolean).join(' · ')}</p></div></div>}
    {c.state === 'uncertain' && <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-[13px] text-amber-900">{c.note || 'A rede não confirmou o envio.'}{c.reply_text ? ` Texto: “${c.reply_text}”` : ''}</p>}
    {c.state !== 'uncertain' && c.note && <p className={`mt-1.5 text-xs ${c.state === 'failed' ? 'text-rose-700' : 'text-slate-500'}`}>{c.note}</p>}
    {working && <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500"><Loader2 size={13} className="animate-spin"/>{c.state === 'writing' ? 'O agente está escrevendo…' : 'Enviando…'}</p>}
    {!c.can_reply && c.state === 'open' && <p className="mt-1.5 text-xs text-slate-500">A rede não permite responder este comentário.</p>}
    {editable && text !== null && <label className="mt-2 block"><span className="sr-only">Resposta para {c.author_name}</span><textarea className="w-full rounded-lg border border-slate-300 p-2 text-sm" rows={3} maxLength={c.private ? 1000 : commentReplyLimit} value={text} onChange={e => setTyped(e.target.value)} placeholder={c.private ? 'Mensagem no direct' : 'Escreva uma resposta pública'}/></label>}
    {canManage && <div className="mt-2 flex flex-wrap gap-2">
      {editable && (text === null ? <button type="button" className={small} onClick={() => setTyped('')}><MessageCircle size={14} className="text-blue-600"/>Responder</button>
        : <button type="button" className={primary} disabled={Boolean(busy) || !text.trim()} onClick={async () => { if (await act('reply', { ...base, text, requestId })) setTyped(null); }}>{mark('reply') ? <Loader2 size={14} className="animate-spin"/> : <Send size={14}/>}{draft && typed === null ? 'Aprovar e enviar' : 'Enviar'}</button>)}
      {promised && <button type="button" className={small} disabled={Boolean(busy)} onClick={() => void act('promise-done', base)}>{mark('promise-done') ? <Loader2 size={14} className="animate-spin"/> : <Check size={14} className="text-emerald-600"/>}Resolvido</button>}
      {editable && canSuggest && !c.private && <button type="button" className={small} disabled={Boolean(busy)} onClick={async () => { const b = await act('suggest', base); if (typeof b?.text === 'string') setTyped(b.text); }}>{mark('suggest') ? <Loader2 size={14} className="animate-spin"/> : <Sparkles size={14} className="text-violet-600"/>}Sugerir</button>}
      {['open', 'draft', 'failed', 'uncertain'].includes(c.state) && <button type="button" className={small} disabled={Boolean(busy)} onClick={() => void act('skip', base)}><EyeOff size={14} className="text-slate-400"/>{c.state === 'uncertain' ? 'Já conferi' : 'Ignorar'}</button>}
      {c.state === 'skipped' && <button type="button" className={small} disabled={Boolean(busy)} onClick={() => void act('reopen', base)}><Undo2 size={14} className="text-blue-600"/>Voltar para a fila</button>}
      {c.network === 'tiktok' && !working && <>
        <button type="button" className={small} aria-pressed={c.liked} disabled={Boolean(busy)} onClick={() => void act(c.liked ? 'unlike' : 'like', base)}>{mark('like') || mark('unlike') ? <Loader2 size={14} className="animate-spin"/> : <Heart size={14} className={c.liked ? 'fill-rose-600 text-rose-600' : 'text-rose-600'}/>}{c.liked ? 'Curtido' : 'Curtir'}</button>
        <button type="button" className={small} disabled={Boolean(busy)} title={c.hidden ? 'Todos voltam a ver no TikTok' : 'Ninguém mais vê no TikTok'} onClick={() => void act(c.hidden ? 'show' : 'hide', base)}>{mark('hide') || mark('show') ? <Loader2 size={14} className="animate-spin"/> : <Eye size={14} className={c.hidden ? 'text-slate-400' : 'text-slate-600'}/>}{c.hidden ? 'Mostrar no TikTok' : 'Ocultar no TikTok'}</button></>}
    </div>}
  </li>;
}
