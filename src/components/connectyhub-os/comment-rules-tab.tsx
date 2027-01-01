'use client';
import { useEffect, useState } from 'react';
import { Check, Loader2, MessageSquareReply, Pause, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import type { CommentAutomation } from '@/lib/meta/comment-automations';
import { commentNetworkNames, type CommentRule, type CommentsOverview, type MetaCommentNetwork } from '@/lib/social/comments-model';
import { newPostAutomation, postAutomationIssue } from '@/lib/social/post-comments-model';
import type { SocialShell } from '@/lib/social/policy';
import { CommentAutomationFields } from './comment-automation-fields';
import { SocialBrandMark } from './social-brand-marks';

type Act = (action: string, body: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
const small = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const primary = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700 disabled:opacity-50';
const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const split = ({ agentId, ...rule }: CommentRule): { agentId: string; rule: CommentAutomation } => ({ agentId, rule });

export function CommentRulesTab({ data, busy, act, shell, companyId, authorize }: { data: CommentsOverview; busy: string; act: Act; shell: SocialShell; companyId: string; authorize: (n: MetaCommentNetwork) => React.ReactNode }) {
  const [editing, setEditing] = useState<CommentRule | null>(null), [removing, setRemoving] = useState('');
  const agentName = (id: string) => data.agents.find(a => a.id === id)?.name ?? 'Agente pausado';
  const start = () => { const { agentId, ...fields } = newPostAutomation(data.agents[0]?.id); void agentId; setEditing({ ...fields, agentId: data.agents[0]?.id ?? '', id: crypto.randomUUID(), name: '', enabled: true, platform: data.networks.find(n => n.status === 'ready' && (n.network === 'instagram' || n.network === 'facebook'))?.network === 'facebook' ? 'facebook' : 'instagram', trigger: 'keyword', postIds: [], action: 'private_message' }); };
  if (editing) return <RuleEditor key={editing.id} first={editing} data={data} busy={busy} act={act} shell={shell} companyId={companyId} authorize={authorize} onDone={() => setEditing(null)}/>;
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-2"><p className="min-w-0 flex-1 basis-60 text-[13px] text-slate-600">Você pede um comentário no post, o agente entende quem pediu e manda a mensagem no direct. Funciona no Instagram e no Facebook.</p>{data.canManage && <button type="button" className={primary} disabled={Boolean(busy)} onClick={start}><Plus size={15}/>Nova automação</button>}</div>
    {data.problems.map(p => <p key={p} role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">{p}</p>)}
    {!data.rules.length ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500"><MessageSquareReply size={30} className="mx-auto mb-2 text-slate-300"/>Nenhuma automação ainda. Crie aqui ou ao publicar um vídeo.</div>
      : <ul className="space-y-2">{data.rules.map(r => <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
        <SocialBrandMark brand={r.platform} size={22}/>
        <div className="min-w-0 flex-1 basis-52"><p className="flex min-w-0 items-center gap-2 font-medium"><span className="truncate">{r.name || 'Automação'}</span><span className={`shrink-0 rounded-full px-2 text-[11px] leading-5 ${r.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{r.enabled ? 'Ligada' : 'Pausada'}</span></p>
          <p className="truncate text-xs text-slate-500">{r.trigger === 'keyword' ? `Pediu “${r.keywords.join('”, “')}”` : 'Qualquer comentário'} → {r.action === 'public_ai' ? 'resposta no comentário' : r.publicReply ? 'direct e resposta no comentário' : 'direct'} · {r.postIds.length ? r.id.startsWith('post-') || r.postIds.length === 1 ? '1 publicação' : `${r.postIds.length} publicações` : 'todas as publicações'} · {agentName(r.agentId)}</p></div>
        {data.canManage && (removing === r.id ? <div className="flex gap-2"><button type="button" className={`${small} border-rose-300 text-rose-700`} disabled={Boolean(busy)} onClick={async () => { if (await act('rule-delete', { network: r.platform, id: r.id })) setRemoving(''); }}>Excluir de vez</button><button type="button" className={small} onClick={() => setRemoving('')}>Cancelar</button></div>
          : <div className="flex gap-1.5"><button type="button" className={small} disabled={Boolean(busy)} onClick={() => { const s = split(r); void act('rule', { network: r.platform, id: r.id, agentId: s.agentId, rule: { ...s.rule, enabled: !r.enabled } }); }}>{r.enabled ? <Pause size={14} className="text-amber-600"/> : <Play size={14} className="text-emerald-600"/>}{r.enabled ? 'Pausar' : 'Ligar'}</button>
            <button type="button" className={small} aria-label={`Editar ${r.name}`} onClick={() => setEditing(r)}><Pencil size={14} className="text-blue-600"/></button><button type="button" className={small} aria-label={`Excluir ${r.name}`} onClick={() => setRemoving(r.id)}><Trash2 size={14} className="text-rose-600"/></button></div>)}
      </li>)}</ul>}
  </div>;
}

function RuleEditor({ first, data, busy, act, shell, companyId, authorize, onDone }: { first: CommentRule; data: CommentsOverview; busy: string; act: Act; shell: SocialShell; companyId: string; authorize: (n: MetaCommentNetwork) => React.ReactNode; onDone: () => void }) {
  const [r, setR] = useState(first), change = (patch: Partial<CommentRule>) => setR(v => ({ ...v, ...patch })), isPublic = r.action === 'public_ai';
  const net = data.networks.find(n => n.network === r.platform);
  const issue = isPublic ? (r.trigger === 'keyword' && !r.keywords.some(k => k.trim()) ? 'Escreva o que você pediu para comentarem.' : !r.agentId ? 'Escolha o agente.' : r.trigger === 'any_comment' && !r.postIds.length ? 'Escolha as publicações, ou use Resposta automática para a rede toda.' : null) : postAutomationIssue(r.trigger === 'any_comment' ? { ...r, keywords: ['x'] } : r);
  const save = async () => { const s = split({ ...r, name: r.name.trim() || (r.trigger === 'keyword' ? `Pediu ${r.keywords[0].trim()}` : 'Todos os comentários') }); if (await act('rule', { network: r.platform, id: r.id, ...s })) onDone(); };
  return <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
    <div className="grid gap-3 sm:grid-cols-2">
      <div><p className="text-[13px] font-medium">Rede</p><div className="mt-1 grid grid-cols-2 gap-1.5">{(['instagram', 'facebook'] as const).map(n => <button key={n} type="button" aria-pressed={r.platform === n} onClick={() => { if (r.platform !== n) change({ platform: n, postIds: [] }); }} className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border text-[13px] font-medium ${r.platform === n ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-600'}`}><SocialBrandMark brand={n} size={18}/>{commentNetworkNames[n]}</button>)}</div></div>
      <label className="block text-[13px] font-medium">Nome (opcional)<input className="mt-1 h-10 w-full min-w-0 rounded-lg border border-slate-300 px-2.5 font-normal" maxLength={80} value={r.name} onChange={e => change({ name: e.target.value })} placeholder="Ex.: Catálogo de verão"/></label>
    </div>
    {net?.status !== 'ready' ? <p className="rounded-lg bg-amber-50 p-3 text-[13px] text-amber-900">{net?.reason ?? 'Conecte a rede em Contas conectadas.'}</p> : net.canSend === false && authorize(r.platform)}
    <PostPicker key={r.platform} network={r.platform} shell={shell} companyId={companyId} value={r.postIds} onChange={postIds => change({ postIds })}/>
    {isPublic ? <PublicFields r={r} change={change} agents={data.agents}/> : <CommentAutomationFields value={r} agents={data.agents} onChange={change} anyComment={{ on: r.trigger === 'any_comment', onChange: on => change({ trigger: on ? 'any_comment' : 'keyword' }) }}/>}
    <div className="flex flex-wrap items-center gap-2"><button type="button" className={primary} disabled={Boolean(busy || issue)} onClick={() => void save()}>{busy.startsWith('rule') ? <Loader2 size={14} className="animate-spin"/> : <Check size={15}/>}Salvar</button><button type="button" className={small} onClick={onDone}>Cancelar</button>{issue && <span role="status" className="text-[13px] text-amber-800">{issue}</span>}</div>
  </div>;
}
/** Rules made before this screen that only answer in public keep working and can still be changed. */
function PublicFields({ r, change, agents }: { r: CommentRule; change: (p: Partial<CommentRule>) => void; agents: CommentsOverview['agents'] }) {
  const input = 'mt-1 h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 font-normal';
  return <div className="space-y-3"><p className="rounded-lg bg-slate-50 p-2.5 text-[13px] text-slate-600">Esta automação só responde no comentário, sem mensagem no direct.</p><div className="grid gap-3 sm:grid-cols-2">
    {r.trigger === 'keyword' && <label className="block text-[13px] font-medium">O que você pediu para comentarem<input className={input} value={r.keywords.join(',')} onChange={e => change({ keywords: e.target.value.split(',') })}/></label>}
    <label className="block text-[13px] font-medium">Agente<select className={input} value={r.agentId} onChange={e => change({ agentId: e.target.value })}>{!agents.some(a => a.id === r.agentId) && <option value={r.agentId}>Agente pausado: escolha outro</option>}{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
    <label className="block text-[13px] font-medium sm:col-span-2">Orientação<input className={input} maxLength={1000} value={r.text} onChange={e => change({ text: e.target.value })}/></label></div>
    <label className="flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={r.requireApproval} onChange={e => change({ requireApproval: e.target.checked })}/>Quero conferir antes de enviar</label></div>;
}

type Post = { id: string; title: string; at: string; thumb: string | null };
function PostPicker({ network, shell, companyId, value, onChange }: { network: MetaCommentNetwork; shell: SocialShell; companyId: string; value: string[]; onChange: (ids: string[]) => void }) {
  const [posts, setPosts] = useState<Post[] | null>(null), [error, setError] = useState(''), [some, setSome] = useState(value.length > 0);
  useEffect(() => {
    if (!some || posts) return;
    const c = new AbortController();
    fetch(`/api/dashboard/social/comments?posts=${network}&shell=${shell}&companyId=${encodeURIComponent(companyId)}`, { cache: 'no-store', signal: c.signal }).then(async r => { const b = await r.json(); if (!r.ok) throw Error(b.error); setPosts(b.posts); }).catch(e => { if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Não foi possível listar as publicações.'); });
    return () => c.abort();
  }, [some, posts, network, shell, companyId]);
  const other = posts ? value.filter(id => !posts.some(p => p.id === id)).length : 0;
  return <div><p className="text-[13px] font-medium">Publicações</p>
    <div className="mt-1 grid max-w-sm grid-cols-2 gap-1.5">{([[false, 'Todas'], [true, 'Escolher']] as const).map(([v, name]) => <button key={name} type="button" aria-pressed={some === v} onClick={() => { setSome(v); if (!v) onChange([]); }} className={`min-h-9 rounded-lg border text-[13px] font-medium ${some === v ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-600'}`}>{name}</button>)}</div>
    {some && (error ? <p role="alert" className="mt-2 text-[13px] text-amber-800">{error}</p> : !posts ? <p role="status" className="mt-2 text-[13px] text-slate-500">Buscando as publicações…</p> : !posts.length ? <p className="mt-2 text-[13px] text-slate-500">Nenhuma publicação desta rede no painel ainda.</p>
      : <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">{posts.map(p => { const on = value.includes(p.id); return <li key={p.id} className="shrink-0"><button type="button" aria-pressed={on} title={p.title} onClick={() => onChange(on ? value.filter(x => x !== p.id) : [...value, p.id].slice(0, 50))} className={`relative block w-24 overflow-hidden rounded-lg border-2 text-left ${on ? 'border-blue-600' : 'border-transparent'}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- cover hosted by the network */}
        {p.thumb ? <img src={p.thumb} alt="" loading="lazy" className="h-24 w-full rounded-md bg-slate-100 object-cover"/> : <span className="block h-24 w-full rounded-md bg-slate-100"/>}{on && <span className="absolute right-1 top-1 rounded-full bg-blue-600 p-0.5 text-white"><Check size={13}/></span>}<span className="line-clamp-2 px-0.5 text-[11px] leading-tight text-slate-600">{p.title}</span><span className="px-0.5 text-[11px] text-slate-400">{day.format(new Date(p.at))}</span></button></li>; })}</ul>)}
    {some && other > 0 && <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">Mais {other} {other === 1 ? 'publicação' : 'publicações'} fora desta lista.<button type="button" className="inline-flex items-center gap-1 text-rose-700" onClick={() => onChange(value.filter(id => posts!.some(p => p.id === id)))}><X size={12}/>Tirar</button></p>}
    {some && posts && !value.length && <p className="mt-1 text-xs text-amber-800">Sem escolher nenhuma, vale para todas.</p>}
  </div>;
}
