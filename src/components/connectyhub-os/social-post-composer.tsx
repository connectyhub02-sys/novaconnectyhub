'use client';
/* eslint-disable @next/next/no-img-element -- the company's own public files */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Film, ImagePlus, Images, Loader2, Repeat, Send, Sparkles, TriangleAlert, X } from 'lucide-react';
import type { SocialShell } from '@/lib/social/policy';
import type { WhatsappPublishingOverview } from '@/lib/social/whatsapp-delivery';
import { extraNames, type WhatsappChoice } from '@/lib/social/whatsapp-extra';
import type { PhotoPlace, PostResult } from '@/lib/social/photo-post';
import type { CreativeReport } from '@/lib/meta/creative-policy';
import { routineExtra, type RoutinePost } from '@/lib/whatsapp/routine-post-model';
import { DateTimePicker } from './date-time-picker';
import { DriveFileButton } from './drive-file-button';
import { SocialBrandMark } from './social-brand-marks';
import { extraIssue, useWhatsappPlaces, WhatsappExtraEditor, WhatsappPlacePicker, WhatsappPreview } from './whatsapp-places';

export type PostFile = { id?: string; url: string; type: 'image' | 'video' };
type Place = PhotoPlace | 'whatsapp';
const places: { id: Place; name: string }[] = [{ id: 'instagram', name: 'Instagram' }, { id: 'facebook', name: 'Facebook' }, { id: 'instagram_story', name: 'Story do Instagram' }, { id: 'facebook_story', name: 'Story do Facebook' }, { id: 'whatsapp', name: 'WhatsApp' }];
const placeName = Object.fromEntries(places.map(p => [p.id, p.name]));
const box = 'rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4', heading = 'text-sm font-semibold text-slate-900';
const blue = { backgroundColor: '#2F5BEA', color: '#FFFFFF' }, plain = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const routineKey = 'connecty:rotina';
/** The automation page opens with this post ready to repeat. */
export const keepForRoutine = (name: string, post: RoutinePost) => { try { sessionStorage.setItem(routineKey, JSON.stringify({ name: name.slice(0, 80), post })); } catch { /* the page opens empty */ } };

/** One page for photos, carousels, Stories, texts, buttons, lists and polls, in every place that takes them. */
export function SocialPostComposer({ shell, companyId, canManage, known, accounts, metaPaused = false, library, initial = [], start = 'all', onVideo, onDone, onRoutine }: {
  shell: SocialShell; companyId: string; canManage: boolean; known?: WhatsappPublishingOverview; accounts?: Partial<Record<string, { ready: boolean; label?: string | null; username?: string | null }>>; metaPaused?: boolean;
  library: PostFile[]; initial?: PostFile[]; /** What the owner clicked in the menu. */ start?: 'all' | 'whatsapp'; onVideo: (file: PostFile) => void; onDone: () => void; onRoutine?: () => void;
}) {
  const ready = (p: Place) => p === 'whatsapp' || (!metaPaused && accounts?.[p]?.ready === true);
  const [chosen, setChosen] = useState<Place[]>(() => start === 'whatsapp' ? ['whatsapp'] : (['instagram', 'facebook'] as const).filter(ready));
  const [choice, setChoice] = useState<WhatsappChoice>({}), [text, setText] = useState(''), [link, setLink] = useState(''), [files, setFiles] = useState<PostFile[]>(initial);
  const [browse, setBrowse] = useState(false), [page, setPage] = useState(0), [later, setLater] = useState(false), [when, setWhen] = useState(''), [busy, setBusy] = useState<'' | 'file' | 'send'>(''), [error, setError] = useState(''), [results, setResults] = useState<PostResult[] | null>(null);
  const [seen, setSeen] = useState<Place | null>(null), request = useRef(''), top = useRef<HTMLDivElement>(null);
  const wa = chosen.includes('whatsapp'), waPlaces = useWhatsappPlaces({ shell, companyId, active: wa, known }), extra = choice.extra;
  const status = choice.statusIds?.length ?? 0, groups = choice.targetIds?.length ?? 0, channels = choice.channelIds?.length ?? 0, others = chosen.filter((p): p is PhotoPlace => p !== 'whatsapp'), video = files[0]?.type === 'video';
  const touch = () => { request.current = ''; };
  const issue = !chosen.length ? 'Escolha onde publicar.'
    : wa && !status && !groups && !channels ? 'Escolha os lugares do WhatsApp.'
    : video && others.length ? 'Vídeo no Instagram e no Facebook sai pelo editor de vídeo.'
    : others.some(p => p !== 'facebook') && !files.length ? 'Instagram e Stories precisam de uma foto.'
    : wa && extraIssue(extra, channels > 0) ? extraIssue(extra, channels > 0)
    : wa && extra && !groups && !channels ? 'Botões, listas e pesquisas vão para grupos. Marque um grupo.'
    : !text.trim() && !files.length && (others.length || !extra || status || channels) ? 'Escreva um texto ou escolha uma foto.'
    : text.length > 2200 ? 'O texto passa de 2.200 caracteres.' : link && !/^https:\/\/\S+\.\S+/.test(link) ? 'O link começa com https://.' : later && !when ? 'Escolha o dia e a hora.' : null;
  const put = (added: PostFile) => { touch(); setFiles(f => added.type === 'video' || f[0]?.type === 'video' ? [added] : f.some(x => x.url === added.url) ? f : [...f, added].slice(0, 10)); };
  async function add(list: File[]) {
    if (!list.length) return;
    setBusy('file'); setError('');
    try {
      for (const file of list.slice(0, 10)) {
        const form = new FormData(); form.set('file', file); form.set('keepFile', 'false');
        const r = await fetch(`/api/dashboard/meta-organic/media?companyId=${encodeURIComponent(companyId)}`, { method: 'POST', body: form }), b = await r.json().catch(() => ({}));
        if (!r.ok || !b.media) throw Error(b.error ?? 'Não foi possível enviar o arquivo.');
        put({ id: b.media.id, url: b.media.storageUrl, type: String(b.media.contentType).startsWith('video/') ? 'video' : 'image' });
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível enviar o arquivo.'); } finally { setBusy(''); }
  }
  const move = (i: number, by: number) => { touch(); setFiles(f => { const l = [...f], [x] = l.splice(i, 1); l.splice(i + by, 0, x); return l; }); };
  async function send() {
    if (busy || issue) return;
    setBusy('send'); setError('');
    try {
      const r = await fetch('/api/dashboard/social/post', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shell, companyId, places: others, media: files.map(({ url, type }) => ({ url, type })), text, ...(link && others.includes('facebook') && !files.length ? { link } : {}), ...(wa ? { whatsapp: choice } : {}), requestId: request.current ||= crypto.randomUUID(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(later ? { scheduledFor: new Date(when).toISOString() } : {}) }) }), b = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(b.error ?? 'Não foi possível publicar.');
      setResults(b.results); top.current?.scrollIntoView({ block: 'start' });
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível publicar.'); } finally { setBusy(''); }
  }
  if (results) { const bad = results.filter(r => r.state === 'failed'); return <div ref={top} className={`${box} mx-auto max-w-xl space-y-3 text-slate-900`}>
    <h2 className="flex items-center gap-2 text-base font-semibold">{bad.length ? <TriangleAlert size={20} className="text-amber-600"/> : <Check size={20} className="text-emerald-600"/>}{bad.length === results.length ? 'Não foi publicada' : bad.length ? 'Saiu em parte' : later ? 'Agendada' : 'Publicação enviada'}</h2>
    <ul className="divide-y divide-slate-100">{results.map(r => <li key={r.places.join()} className="flex items-center gap-2 py-2 text-sm"><SocialBrandMark brand={r.places[0] as PhotoPlace} size={18}/><span className="font-medium">{r.places.map(p => placeName[p]).join(', ')}</span><span className={`min-w-0 flex-1 text-right ${r.state === 'failed' ? 'text-red-800' : 'text-slate-600'}`}>{r.message}</span></li>)}</ul>
    <div className="flex flex-wrap justify-end gap-2">{onRoutine && (text.trim() || (wa && extra?.kind === 'poll')) && bad.length < results.length && <button type="button" className={plain} onClick={() => { keepForRoutine(text.trim().split('\n')[0], { text: text.trim(), ...(files[0] ? { mediaUrl: files[0].url, mediaKind: files[0].type } : {}), ...(wa ? routineExtra(extra) : {}) }); onRoutine(); }}><Repeat size={15}/>Criar rotina com esta postagem</button>}
      {bad.length > 0 && <button type="button" className={plain} onClick={() => { setChosen(bad.flatMap(r => r.places) as Place[]); touch(); setResults(null); }}>Corrigir e tentar de novo</button>}<button type="button" className="inline-flex min-h-9 items-center rounded-lg px-4 text-sm font-semibold" style={blue} onClick={onDone}>Concluir</button></div></div>; }
  const showing = seen && chosen.includes(seen) ? seen : wa && start === 'whatsapp' ? 'whatsapp' : chosen[0] ?? 'instagram', firstPlace = waPlaces.targets.find(t => t.id === (choice.targetIds?.[0] ?? choice.channelIds?.[0]))?.name;
  const summary = [...others.map(p => placeName[p]), status && `${status} Status`, groups && `${groups} ${groups === 1 ? 'grupo' : 'grupos'}`, channels && `${channels} ${channels === 1 ? 'canal' : 'canais'}`].filter(Boolean).join(' · ');
  const shelf = library.slice(page * 12, page * 12 + 12), pages = Math.ceil(library.length / 12);
  return <div ref={top} className="grid items-start gap-3 text-slate-900 lg:grid-cols-[minmax(0,1fr)_20rem]"><div className="min-w-0 space-y-3">
    <section className={box}><h2 className={heading}>Onde publicar</h2>
      <div className="mt-2 flex flex-wrap gap-1.5">{places.map(p => { const on = chosen.includes(p.id), off = !ready(p.id); return <button key={p.id} type="button" aria-pressed={on} disabled={off} title={off ? 'Conecte em Contas conectadas' : undefined} onClick={() => { touch(); setChosen(c => on ? c.filter(x => x !== p.id) : [...c, p.id]); setSeen(on ? null : p.id); }} className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-2.5 text-sm font-medium disabled:opacity-45 ${on ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}><SocialBrandMark brand={p.id} size={17}/>{p.name}{on && <Check size={14} className="text-blue-700"/>}</button>; })}</div>
      {wa && <div className="mt-3 border-t border-slate-100 pt-3"><WhatsappPlacePicker places={waPlaces} value={choice} onChange={v => { touch(); setChoice(v); }} shell={shell}/></div>}</section>
    <section className={box}><h2 className={heading}>Fotos</h2>
      <div className="mt-2 flex flex-wrap gap-2">{files.map((f, i) => <span key={f.url} className="relative h-20 w-20 overflow-hidden rounded-lg bg-slate-900">{f.type === 'video' ? <video src={f.url} muted preload="metadata" className="h-full w-full object-cover"/> : <img src={f.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover"/>}
          <button type="button" aria-label={`Tirar a foto ${i + 1}`} className="absolute right-0.5 top-0.5 rounded-full p-1" style={{ backgroundColor: '#0F172A', color: '#FFFFFF' }} onClick={() => { touch(); setFiles(l => l.filter(x => x !== f)); }}><X size={12}/></button>
          {files.length > 1 && <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/60 px-1 text-xs" style={{ color: '#FFFFFF' }}><button type="button" aria-label="Mover para antes" disabled={!i} className="p-0.5 disabled:opacity-30" onClick={() => move(i, -1)}><ArrowLeft size={12}/></button>{i + 1}<button type="button" aria-label="Mover para depois" disabled={i === files.length - 1} className="p-0.5 disabled:opacity-30" onClick={() => move(i, 1)}><ArrowRight size={12}/></button></span>}</span>)}
        {files.length < 10 && !video && <label className={`flex h-20 min-w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-blue-300 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 ${files.length ? '' : 'w-full sm:w-64'}`}>{busy === 'file' ? <Loader2 size={18} className="animate-spin"/> : <ImagePlus size={18}/>}{busy === 'file' ? 'Enviando…' : files.length ? 'Mais fotos' : 'Escolher fotos'}<input type="file" multiple className="sr-only" accept={wa ? 'image/jpeg,image/png,image/webp,video/mp4' : 'image/jpeg,image/png,image/webp'} disabled={Boolean(busy) || !canManage} onChange={e => { void add([...(e.target.files ?? [])]); e.target.value = ''; }}/></label>}</div>
      <div className="mt-2 flex flex-wrap items-center gap-2">{library.length > 0 && <button type="button" className={plain} aria-expanded={browse} onClick={() => setBrowse(!browse)}><Images size={15}/>{browse ? 'Fechar biblioteca' : 'Biblioteca'}</button>}{!busy && files.length < 10 && <DriveFileButton key={companyId} org={companyId} onFile={file => void add([file])}/>}</div>
      {browse && <div className="mt-2 rounded-lg bg-slate-50 p-2"><ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">{shelf.map(f => { const on = files.some(x => x.url === f.url); return <li key={f.url}><button type="button" aria-pressed={on} aria-label={on ? 'Tirar da publicação' : 'Usar esta mídia'} onClick={() => on ? (touch(), setFiles(l => l.filter(x => x.url !== f.url))) : put(f)} className={`relative block aspect-square w-full overflow-hidden rounded-md bg-slate-900 ${on ? 'ring-2 ring-blue-600' : ''}`}>{f.type === 'video' ? <><video src={f.url} muted preload="none" className="h-full w-full object-cover"/><Film size={16} className="absolute left-1 top-1" style={{ color: '#FFFFFF' }}/></> : <img src={f.url} alt="" loading="lazy" className="h-full w-full object-cover"/>}{on && <span className="absolute right-1 top-1 rounded-full p-0.5" style={blue}><Check size={12}/></span>}</button></li>; })}</ul>
        {pages > 1 && <div className="mt-2 flex items-center justify-end gap-2 text-xs text-slate-600"><button type="button" className={plain} disabled={!page} onClick={() => setPage(page - 1)}>Anterior</button>{page + 1} de {pages}<button type="button" className={plain} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Próxima</button></div>}</div>}
      {video && others.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-sm text-amber-950"><span className="min-w-0 flex-1 basis-52">Este vídeo pode ir para todas as redes, com corte e capa, no editor de vídeo.</span><button type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold" style={blue} onClick={() => onVideo(files[0])}><Film size={15}/>Continuar com este vídeo</button></div>}</section>
    <section className={box}><div className="flex items-center justify-between"><h2 className={heading}>Texto</h2><span className={`text-xs tabular-nums ${text.length > 2200 ? 'text-red-700' : 'text-slate-500'}`}>{text.length}/2200</span></div>
      <textarea aria-label="Texto" rows={5} className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm" placeholder="Legenda, chamada e hashtags" value={text} onChange={e => { touch(); setText(e.target.value); }}/>
      {others.includes('facebook') && !files.length && <label className="mt-2 block text-xs font-medium text-slate-700">Link no Facebook<input type="url" className="mt-1 min-h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm" placeholder="https://" value={link} onChange={e => { touch(); setLink(e.target.value.trim()); }}/></label>}
      {files.length > 0 && !video && <Review key={files.map(f => f.url).join()} companyId={companyId} files={files} library={library} text={text} canManage={canManage} onUse={v => { touch(); setText(v); }}/>}</section>
    {wa && <section className={box}><h2 className={`${heading} mb-2`}>Botões, lista ou pesquisa <span className="font-normal text-slate-500">nos grupos</span></h2><WhatsappExtraEditor value={extra} onChange={v => { touch(); setChoice(c => ({ ...c, extra: v })); }} places={waPlaces} toChannel={channels > 0}/>
      {extra && (status > 0 || others.length > 0) && <p className="mt-2 text-xs text-slate-600">{extraNames[extra.kind]} só no WhatsApp, em grupos. Nos outros lugares sai o texto e a foto.</p>}</section>}
    <section className={box}><div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Quando publicar">{([[false, 'Publicar agora'], [true, 'Agendar']] as const).map(([v, name]) => <button key={name} type="button" role="radio" aria-checked={later === v} onClick={() => { touch(); setLater(v); }} className={later === v ? 'min-h-9 rounded-lg px-3 text-sm font-semibold' : plain} style={later === v ? blue : undefined}>{name}</button>)}</div>{later && <div className="mt-2"><DateTimePicker value={when} onChange={v => { touch(); setWhen(v); }}/></div>}</section>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <div className="sticky bottom-0 z-10 flex items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-lg"><p role="status" className={`mr-auto min-w-0 text-sm ${issue ? 'text-amber-800' : 'text-slate-600'}`}>{issue ?? summary}</p>
      <button type="button" disabled={Boolean(busy || issue) || !canManage} onClick={() => void send()} className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:opacity-50" style={{ backgroundColor: '#16A34A', color: '#FFFFFF' }}>{busy === 'send' ? <Loader2 size={15} className="animate-spin"/> : <Send size={15}/>}{busy === 'send' ? 'Enviando…' : later ? 'Agendar' : 'Publicar'}</button></div>
  </div><aside className="min-w-0 space-y-2 lg:sticky lg:top-4"><h2 className={heading}>Prévia</h2>{chosen.length > 1 && <div className="flex flex-wrap gap-1.5">{places.filter(p => chosen.includes(p.id)).map(p => <button key={p.id} type="button" aria-label={`Prévia: ${p.name}`} title={p.name} aria-pressed={p.id === showing} onClick={() => setSeen(p.id)} className={`rounded-lg border p-1.5 ${p.id === showing ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'}`}><SocialBrandMark brand={p.id} size={18}/></button>)}</div>}
    {showing === 'whatsapp' ? <WhatsappPreview text={text} files={files} extra={status && !groups && !channels ? undefined : extra} place={firstPlace ?? (status && !groups && !channels ? 'Meu Status' : 'Grupo')}/> : <NetworkPreview place={showing} name={accounts?.[showing]?.username ?? accounts?.[showing]?.label ?? 'Sua empresa'} text={text} files={files.filter(f => f.type === 'image')}/>}</aside></div>;
}

function NetworkPreview({ place, name, text, files }: { place: PhotoPlace; name: string; text: string; files: PostFile[] }) {
  const [at, setAt] = useState(0), i = Math.min(at, Math.max(0, files.length - 1)), photo = files[i];
  if (place.endsWith('_story')) return <div className="relative aspect-[9/16] w-full max-w-60 overflow-hidden rounded-2xl bg-slate-900">{files[0] ? <img src={files[0].url} alt="" className="h-full w-full object-contain"/> : <span className="flex h-full items-center justify-center p-4 text-center text-sm" style={{ color: '#CBD5E1' }}>Sua foto em tela cheia</span>}<span className="absolute inset-x-2 top-2 h-0.5 rounded bg-white/70"/><span className="absolute left-3 top-4 flex items-center gap-2 text-xs font-semibold" style={{ color: '#FFFFFF' }}><SocialBrandMark brand={place} size={20}/>{name}</span></div>;
  return <article className="w-full max-w-xs overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><p className="flex items-center gap-2 p-2.5 text-sm font-semibold"><SocialBrandMark brand={place} size={22}/><span className="truncate">{name}</span></p>
    {place === 'facebook' && text && <p className="line-clamp-4 whitespace-pre-wrap break-words px-2.5 pb-2 text-sm">{text}</p>}
    {photo ? <div className="relative aspect-square bg-slate-100"><img src={photo.url} alt="" className="h-full w-full object-cover"/>{files.length > 1 && <><span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs" style={{ color: '#FFFFFF' }}>{i + 1}/{files.length}</span>{i > 0 && <button type="button" aria-label="Foto anterior" className="absolute left-2 top-1/2 rounded-full bg-white/90 p-1" onClick={() => setAt(i - 1)}><ArrowLeft size={15}/></button>}{i < files.length - 1 && <button type="button" aria-label="Próxima foto" className="absolute right-2 top-1/2 rounded-full bg-white/90 p-1" onClick={() => setAt(i + 1)}><ArrowRight size={15}/></button>}</>}</div> : (place === 'instagram' || !text) && <div className="flex aspect-square items-center justify-center bg-slate-100 text-sm text-slate-500">Sua foto aqui</div>}
    {place === 'instagram' && <p className="line-clamp-4 whitespace-pre-wrap break-words p-2.5 text-sm">{text || <span className="text-slate-400">Sua legenda</span>}</p>}</article>;
}

type Job = { id: string; status: string; result: CreativeReport | null; charge_credits: number | null; error_message: string | null };
/** The opinion of the AI about these photos, only when asked: it spends credits. */
function Review({ companyId, files, library, text, canManage, onUse }: { companyId: string; files: PostFile[]; library: PostFile[]; text: string; canManage: boolean; onUse: (text: string) => void }) {
  const [asking, setAsking] = useState(false), [price, setPrice] = useState<number | null>(null), [busy, setBusy] = useState(false), [job, setJob] = useState<Job | null>(null), [error, setError] = useState(''), alive = useRef(true);
  const ids = files.map(f => f.id ?? library.find(l => l.url === f.url)?.id), url = `/api/dashboard/meta-creative?companyId=${encodeURIComponent(companyId)}`;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  if (ids.some(id => !id)) return null;
  async function ask() { setAsking(true); try { const r = await fetch(url, { cache: 'no-store' }), b = await r.json(); setPrice((b.tariffs as { feature: string; minimum: number }[] | undefined)?.find(t => t.feature.includes('image'))?.minimum ?? null); } catch { setPrice(null); } }
  async function run() {
    setBusy(true); setError('');
    try {
      const id = crypto.randomUUID(), r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId: id, mode: 'analysis', mediaId: ids[0], mediaIds: ids, productId: null, sourceAnalysisId: null, prompt: text ? `Legenda atual: ${text.slice(0, 1500)}` : '', goal: 'Publicação orgânica', audience: '', destination: '', budgetMode: 'CBO', dailyBudget: null, currency: null, adCount: 3, analyze: true, assistance: 'automatic' }) }), b = await r.json();
      if (!r.ok) throw Error(b.error ?? 'Análise indisponível.');
      const mine = (b.jobs as Job[]).find(j => j.id === id); if (!mine?.result) throw Error(mine?.error_message ?? 'A análise ficou no histórico do Estúdio de criativos.');
      if (alive.current) setJob(mine);
    } catch (e) { if (alive.current) setError(e instanceof Error ? e.message : 'Análise indisponível.'); } finally { if (alive.current) setBusy(false); }
  }
  const report = job?.result, caption = report?.captions[0] && [report.captions.find(c => /insta/i.test(c.platform))?.text ?? report.captions[0].text, (report.hashtags ?? []).join(' ')].filter(Boolean).join('\n\n');
  return <div className="mt-2">{!asking ? <button type="button" className={plain} disabled={!canManage} onClick={() => void ask()}><Sparkles size={15} className="text-violet-600"/>Pedir opinião da IA</button> : !report ? <div className="flex flex-wrap items-center gap-2 rounded-lg bg-violet-50 p-2.5 text-sm text-violet-950"><span className="min-w-0 flex-1 basis-52">{busy ? 'Analisando a foto e o texto…' : `Dá uma nota e sugere uma legenda. Usa ${price ? `a partir de ${price.toLocaleString('pt-BR')} créditos` : 'seus créditos de IA'}.`}</span><button type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold disabled:opacity-60" style={{ backgroundColor: '#6D28D9', color: '#FFFFFF' }} disabled={busy} onClick={() => void run()}>{busy ? <Loader2 size={15} className="animate-spin"/> : <Sparkles size={15}/>}Analisar</button></div>
    : <div className="space-y-2 rounded-lg bg-violet-50 p-3 text-sm text-violet-950"><p><b>{report.score === null ? 'Sem nota' : `Nota ${report.score} de 100.`}</b> {report.summary}</p>{report.improvements.length > 0 && <ul className="list-disc space-y-0.5 pl-5">{report.improvements.slice(0, 3).map(x => <li key={x}>{x}</li>)}</ul>}{caption && <div className="flex flex-wrap items-center gap-2"><button type="button" className={plain} onClick={() => onUse(caption.slice(0, 2200))}>Usar a legenda sugerida</button>{job?.charge_credits != null && <span className="text-xs">{Number(job.charge_credits).toLocaleString('pt-BR')} créditos usados</span>}</div>}</div>}
    {error && <p role="alert" className="mt-1 text-sm text-red-800">{error}</p>}</div>;
}
