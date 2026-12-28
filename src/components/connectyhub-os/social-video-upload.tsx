'use client';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Film, Loader2, Pause, RefreshCw, Trash2 } from 'lucide-react';
import type { SocialShell } from '@/lib/social/policy';
import type { SocialUploadView } from '@/lib/social/upload-policy';
import { resumableVideoUpload } from '@/lib/social/resumable-upload-client';
import { SocialVideoFilePicker } from './social-video-file-picker';
const plain = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50';
const strong = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50';
const mb = (n: number) => Math.round(n / 1024 / 1024);
const size = (n: number) => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB` : `${mb(n)} MB`;
const waitingText: Record<string, string> = { initializing: 'Envio incompleto', uploading: 'Envio incompleto', processing: 'Conferindo a qualidade…', failed: 'Não passou na conferência' };
type State = { enabled: boolean; maxBytes: number; availableBytes: number; uploads: SocialUploadView[] };
type Stage = 'reading' | 'sending' | 'checking' | 'ready';
type Job = { name: string; size: number; stage: Stage; percent: number; stopped?: 'paused' | 'broken' | 'refused'; error?: string };
const stages: [Stage, string][] = [['reading', 'Preparar'], ['sending', 'Enviar'], ['checking', 'Conferir'], ['ready', 'Aprovado']];
/** One bar for the whole way. Only the upload itself has a measured percentage. */
const overall = (j: Job) => j.stage === 'reading' ? j.percent * 0.1 : j.stage === 'sending' ? 10 + j.percent * 0.75 : j.stage === 'checking' ? 92 : 100;
const headline = (j: Job) => j.stopped === 'paused' ? 'Envio pausado' : j.stopped === 'refused' ? 'Este vídeo não passou na conferência' : j.stopped === 'broken' ? 'O envio parou'
  : j.stage === 'reading' ? 'Preparando o vídeo…' : j.stage === 'sending' ? `Enviando o vídeo: ${j.percent}%` : j.stage === 'checking' ? 'Vídeo recebido. Conferindo a qualidade…' : 'Vídeo aprovado! Abrindo a prévia…';
const detail = (j: Job) => j.error ?? (j.stopped === 'paused' ? 'Continue de onde parou quando quiser.' : j.stage === 'checking' ? 'Estou vendo imagem, som, duração e formato. Vídeo curto leva alguns segundos; vídeo grande pode levar alguns minutos.' : j.stage === 'ready' ? 'Agora é só escolher as redes.' : 'Deixe esta janela aberta até o envio terminar.');

/** What is happening to the chosen file, one stage at a time. */
export function UploadProgress({ job }: { job: Job }) {
  const at = stages.findIndex(([s]) => s === job.stage), bad = job.stopped === 'broken' || job.stopped === 'refused', done = job.stage === 'ready';
  return <div>
    <div className="flex items-center gap-3"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${bad ? 'bg-red-100 text-red-700' : done ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>{bad ? <AlertTriangle size={20}/> : done ? <Check size={20}/> : job.stopped ? <Pause size={20}/> : <Loader2 size={20} className="animate-spin"/>}</span>
      <div className="min-w-0 flex-1"><p role={bad ? 'alert' : 'status'} className="text-base font-semibold text-slate-900">{headline(job)}</p><p className="truncate text-xs text-slate-600">{job.name} · {size(job.size)}</p></div></div>
    <div role="progressbar" aria-label="Andamento do vídeo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(overall(job))} className="mt-4 h-3 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full transition-[width] duration-500 ${bad ? 'bg-red-600' : done ? 'bg-emerald-600' : 'bg-blue-600'} ${job.stage === 'checking' && !job.stopped ? 'animate-pulse' : ''}`} style={{ width: `${overall(job)}%` }}/></div>
    <ol className="mt-2 grid grid-cols-4 gap-1 text-center text-xs">{stages.map(([key, name], i) => { const past = i < at || done; return <li key={key} aria-current={i === at ? 'step' : undefined} className={`flex items-center justify-center gap-1 ${past ? 'font-medium text-emerald-700' : i === at ? bad ? 'font-semibold text-red-700' : 'font-semibold text-blue-700' : 'text-slate-500'}`}>{past && <Check size={13} className="shrink-0"/>}{name}</li>; })}</ol>
    <p className={`mt-3 text-sm ${bad ? 'text-red-700' : 'text-slate-700'}`}>{detail(job)}</p>
  </div>;
}

export function SocialVideoUpload({ shell, companyId, canManage, onReady, onBusy }: { shell: SocialShell; companyId: string; canManage: boolean; onReady: (id: string, name: string) => void | Promise<void>; onBusy?: (busy: boolean) => void }) {
  const [state, setState] = useState<State | null>(null), [job, setJob] = useState<Job | null>(null), [error, setError] = useState(''), [acting, setActing] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null), selected = useRef<string | null>(null), chosen = useRef<File | null>(null), sequence = useRef(0), latest = useRef({ onReady, onBusy });
  useEffect(() => { latest.current = { onReady, onBusy }; });
  const url = `/api/dashboard/social/uploads?shell=${shell}&companyId=${encodeURIComponent(companyId)}`;
  const deliver = async (u: { id: string; name: string }) => {
    selected.current = null;
    setJob(j => j ? { ...j, stage: 'ready', percent: 100 } : j);
    try { await latest.current.onReady(u.id, u.name); setJob(null); }
    catch (e) { setJob(null); setError(e instanceof Error ? e.message : 'O vídeo está pronto, mas a tela não atualizou. Escolha ele na lista abaixo.'); }
    latest.current.onBusy?.(false);
  };
  const refuse = (message: string | null) => { selected.current = null; chosen.current = null; setJob(j => j ? { ...j, stopped: 'refused', error: message ?? 'O arquivo não pôde ser conferido. Envie outro vídeo.' } : j); latest.current.onBusy?.(false); };
  const act = useRef({ deliver, refuse }); useEffect(() => { act.current = { deliver, refuse }; });
  const watching = job?.stage === 'checking' && !job.stopped, pending = Boolean(state?.uploads.some(u => u.status === 'processing'));
  useEffect(() => {
    let alive = true;
    const abort = new AbortController();
    const refresh = async () => {
      try {
        const r = await fetch(url, { cache: 'no-store', signal: abort.signal }), data = await r.json();
        if (!r.ok) throw Error(data.error ?? 'Não foi possível consultar os envios.');
        if (!alive) return;
        setState(data);
        const file = selected.current ? (data.uploads as SocialUploadView[]).find(u => u.id === selected.current) : null;
        if (file?.status === 'ready') await act.current.deliver(file);
        else if (file && ['failed', 'cancelled'].includes(file.status)) act.current.refuse(file.error);
      } catch (e) { if (alive && !abort.signal.aborted && !watching) setError(e instanceof Error ? e.message : 'Não foi possível consultar os envios.'); }
    };
    void refresh();
    const timer = watching || pending ? setInterval(() => { if (!document.hidden) void refresh(); }, watching ? 2000 : 5000) : undefined;
    return () => { alive = false; abort.abort(); clearInterval(timer); };
  }, [url, watching, pending]);
  useEffect(() => () => controller.current?.abort(), []);
  const upload = async (file: File) => {
    setError('');
    if (!state || file.size > state.maxBytes) { setError(`Este vídeo tem ${mb(file.size)} MB. O limite do plano é ${mb(state?.maxBytes ?? 0)} MB por vídeo.`); return; }
    const attempt = ++sequence.current, mine = () => sequence.current === attempt;
    controller.current?.abort();
    const abort = new AbortController(); controller.current = abort; chosen.current = file;
    setJob({ name: file.name, size: file.size, stage: 'reading', percent: 0 }); latest.current.onBusy?.(true);
    try {
      const result = await resumableVideoUpload(file, url, abort.signal, () => {}, false, p => { if (mine()) setJob({ name: file.name, size: file.size, stage: p.phase === 'hashing' ? 'reading' : 'sending', percent: p.percent }); });
      if (!mine()) return;
      selected.current = result.id;
      setState(s => s ? { ...s, uploads: [result, ...s.uploads.filter(u => u.id !== result.id)] } : s);
      setJob({ name: file.name, size: file.size, stage: 'checking', percent: 100 });
      if (result.status === 'ready') await deliver(result);
      else if (result.status === 'failed') refuse(result.error);
    } catch (e) {
      if (!mine()) return;
      setJob(j => j ? abort.signal.aborted ? { ...j, stopped: 'paused' } : { ...j, stopped: 'broken', error: e instanceof Error && !/fetch|network/i.test(e.message) ? e.message : 'A conexão caiu. O que já foi enviado está guardado.' } : j);
      latest.current.onBusy?.(false);
    } finally { if (mine()) controller.current = null; }
  };
  const cancel = async (id: string) => {
    setError(''); setActing(id);
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cancel', id }) }), data = await r.json();
      if (!r.ok) throw Error(data.error); setState(s => s ? { ...s, uploads: s.uploads.map(u => u.id === id ? data : u) } : s);
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível remover agora.'); } finally { setActing(null); }
  };
  const use = async (u: SocialUploadView) => { setError(''); setActing(u.id); try { await latest.current.onReady(u.id, u.name); } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível abrir este vídeo.'); } finally { setActing(null); } };
  const other = () => { chosen.current = null; selected.current = null; setJob(null); };
  if (job) return <section aria-label="Envio do vídeo" className="rounded-xl border border-slate-200 bg-white p-4 text-slate-900 sm:p-5">
    <UploadProgress job={job}/>
    {(job.stopped || job.stage === 'sending') && <div className="mt-4 flex flex-wrap gap-2">
      {job.stage === 'sending' && !job.stopped && <button type="button" className={plain} onClick={() => controller.current?.abort()}><Pause size={16}/>Pausar envio</button>}
      {(job.stopped === 'paused' || job.stopped === 'broken') && <button type="button" className={strong} style={{ color: '#fff' }} onClick={() => { if (chosen.current) void upload(chosen.current); }}><RefreshCw size={16}/>{job.stopped === 'paused' ? 'Continuar envio' : 'Tentar de novo'}</button>}
      {job.stopped && <button type="button" className={plain} onClick={other}>Escolher outro vídeo</button>}</div>}
  </section>;
  const recent = state?.uploads.filter(u => u.status !== 'cancelled').slice(0, 4) ?? [];
  return <div className="space-y-3 text-slate-900">
    <SocialVideoFilePicker disabled={Boolean(acting) || !canManage || !state?.enabled} onSelect={file => void upload(file)}/>
    <p className="text-xs text-slate-600">MP4 · até {state ? mb(state.maxBytes) : '…'} MB · até 60 min</p>
    {!canManage && <p className="text-sm text-slate-600">Peça a um gestor desta empresa para carregar vídeos.</p>}
    {canManage && !state && !error && <p role="status" className="text-sm text-slate-600">Abrindo o envio…</p>}
    {canManage && state && !state.enabled && <p className="text-sm text-amber-800">O envio de vídeos ainda não está disponível para esta empresa.</p>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {recent.length > 0 && <div><p className="mb-2 text-sm font-semibold">Ou use um vídeo que você já enviou</p><ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{recent.map(u => <li key={u.id} className="flex items-center gap-3 p-2.5 text-sm">
      <Film size={18} className="shrink-0 text-slate-500"/><span className="min-w-0 flex-1"><span className="block truncate font-medium">{u.name}</span><span className={`block text-xs ${u.status === 'failed' ? 'text-red-700' : 'text-slate-600'}`}>{u.error ?? (u.status === 'ready' ? size(u.size) : waitingText[u.status] ?? u.status)}</span></span>
      {u.status === 'ready' ? <button type="button" className={plain} disabled={Boolean(acting) || !canManage} onClick={() => void use(u)}>{acting === u.id && <Loader2 size={14} className="animate-spin"/>}Usar</button> : <button type="button" className={plain} aria-label={`Remover ${u.name}`} disabled={Boolean(acting) || !canManage} onClick={() => void cancel(u.id)}><Trash2 size={16}/></button>}
    </li>)}</ul></div>}
  </div>;
}
