'use client';
/* eslint-disable @next/next/no-img-element -- Provider thumbnails are short-lived CDN URLs. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from 'radix-ui';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Film, Loader2, X } from 'lucide-react';
import type { ContentReference } from '@/lib/social/content-groups-model';
import { captionIssue, type CreatorInfo, type Target } from '@/lib/social/publishing-policy';
import { adaptCaption, republishOptions, republishTimes, republishTitle, scheduleIssue, type RepublishAccount, type RepublishNetwork, type RepublishOption } from '@/lib/social/republish-plan';
import type { RepublishResult, RepublishSource } from '@/lib/social/republish';
import { videoDescription } from '@/lib/social/video-capabilities';
import type { SocialShell } from '@/lib/social/policy';
import { SocialBrandMark } from './social-brand-marks';
import { SocialVideoUpload } from './social-video-upload';

export type RepublishItem = {
  key: string; title: string; caption: string; thumb: string | null; origin: ContentReference[]; published: Target[]; pending: Target[];
  /** Posts loaded in the list with this same text and not grouped with it. */
  similar: { network: Target; date: string; reference?: ContentReference }[];
};
type Source = RepublishSource | { kind: 'loading' };
type Mode = 'now' | 'schedule' | 'draft';
type Text = { caption: string; title: string };
const names: Record<RepublishNetwork, string> = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', tiktok: 'TikTok', threads: 'Threads', x: 'X', linkedin: 'LinkedIn' };
const label = (t: Target) => names[t as RepublishNetwork] ?? t;
const steps = ['Redes', 'Textos', 'Quando'] as const;
const intervals = [[60, '1 hora'], [180, '3 horas'], [360, '6 horas'], [720, '12 horas'], [1440, '1 dia'], [2880, '2 dias'], [10080, '1 semana']] as const;
const tiktokPrivacy: Record<string, string> = { PUBLIC_TO_EVERYONE: 'Todos', MUTUAL_FOLLOW_FRIENDS: 'Amigos', FOLLOWER_OF_CREATOR: 'Seguidores', SELF_ONLY: 'Somente eu' };
const plain = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50';
const strong = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50';
const field = 'mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900';
const white = { color: '#FFFFFF' };
const day = (v: string | number) => new Date(v).toLocaleDateString('pt-BR');
const moment = (v: number) => new Date(v).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const tomorrowAtNine = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return localInput(d); };

export function SocialRepublishDialog({ items, companyId, shell, networks, accounts, facebookVideo, uploads, library, onClose, onDone }: {
  items: RepublishItem[]; companyId: string; shell: SocialShell; networks: readonly RepublishNetwork[]; accounts?: Partial<Record<Target, RepublishAccount>>;
  facebookVideo: boolean; uploads: boolean; library: { id: string; title: string }[]; onClose: () => void; onDone: () => void;
}) {
  const [step, setStep] = useState(0), [sources, setSources] = useState<Record<string, Source>>({});
  const [toggled, setToggled] = useState<Record<string, boolean>>({}), [texts, setTexts] = useState<Record<string, Text>>({});
  const [current, setCurrent] = useState(0), [network, setNetwork] = useState<RepublishNetwork | null>(null), [uploading, setUploading] = useState<string | null>(null);
  const [youtube, setYoutube] = useState<{ privacy: string; madeForKids: string; synthetic: boolean }>({ privacy: 'public', madeForKids: '', synthetic: false });
  const [creator, setCreator] = useState<{ accountId: string; info: CreatorInfo } | null>(null), [creatorError, setCreatorError] = useState('');
  const [tiktok, setTiktok] = useState({ privacy: '', comments: true, isAigc: false, consent: false });
  const [mode, setMode] = useState<Mode | null>(null), [start, setStart] = useState(tomorrowAtNine), [every, setEvery] = useState(1440);
  const [results, setResults] = useState<Record<string, RepublishResult[] | string>>({}), [sending, setSending] = useState(false), [error, setError] = useState(''), [now, setNow] = useState(() => Date.now());
  const asked = useRef(new Set<string>());
  const call = useCallback(async (body: Record<string, unknown>) => {
    const r = await fetch(`/api/dashboard/social/publishing?shell=${shell}&companyId=${encodeURIComponent(companyId)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shell, companyId, ...body }) });
    const data = await r.json().catch(() => null);
    if (!r.ok || !data) throw Error(data?.error ?? 'Não foi possível concluir. Tente de novo.');
    return data;
  }, [companyId, shell]);
  const find = useCallback(async (key: string, body: Record<string, unknown>) => {
    setSources(s => ({ ...s, [key]: { kind: 'loading' } }));
    let found: Source;
    try { found = await call({ action: 'republish-source', ...body }); }
    catch (e) { found = { kind: 'missing', message: e instanceof Error ? e.message : 'Arquivo indisponível.' }; }
    setSources(s => ({ ...s, [key]: found }));
  }, [call]);
  // One at a time: each may copy a video from the network.
  useEffect(() => {
    let alive = true;
    void (async () => { for (const item of items) { if (!alive) return; if (asked.current.has(item.key)) continue; asked.current.add(item.key); await find(item.key, { origin: item.origin }); } })();
    return () => { alive = false; };
  }, [items, find]);

  const options = useMemo(() => Object.fromEntries(items.map(item => {
    const source = sources[item.key];
    if (!source || source.kind === 'loading' || source.kind === 'missing') return [item.key, [] as RepublishOption[]];
    return [item.key, republishOptions({ media: source.kind === 'video' ? { kind: 'video', check: source.check } : { kind: source.kind, items: source.items },
      published: item.published, pending: item.pending, networks, accounts, facebookVideo, tiktokMaxSeconds: creator?.info.max_video_post_duration_sec })];
  })), [items, sources, networks, accounts, facebookVideo, creator]);
  const isOn = (item: RepublishItem, option: RepublishOption) => option.state === 'ready' && (toggled[`${item.key}:${option.target}`] ?? !item.similar.some(s => s.network === option.target));
  const chosen = items.map(item => ({ item, targets: (options[item.key] ?? []).filter(o => isOn(item, o)).map(o => o.target) })).filter(c => c.targets.length);
  const total = chosen.reduce((n, c) => n + c.targets.length, 0);
  const uses = (t: RepublishNetwork) => chosen.some(c => c.targets.includes(t));
  const wantsTiktok = uses('tiktok');
  const textOf = (item: RepublishItem, target: RepublishNetwork): Text => texts[`${item.key}:${target}`] ?? { caption: adaptCaption(target, item.caption), title: republishTitle(item.title, item.caption) };
  const setText = (item: RepublishItem, target: RepublishNetwork, patch: Partial<Text>) => setTexts(t => ({ ...t, [`${item.key}:${target}`]: { ...textOf(item, target), ...patch } }));
  useEffect(() => {
    if (!wantsTiktok || creator || creatorError) return;
    let alive = true;
    void call({ action: 'creator' }).then(r => { if (!alive) return; setCreator(r); const levels: string[] = r.info.privacy_level_options; setTiktok(t => ({ ...t, privacy: levels.length === 1 ? levels[0] : '', comments: !r.info.comment_disabled })); })
      .catch(e => { if (alive) setCreatorError(e instanceof Error ? e.message : 'TikTok indisponível.'); });
    return () => { alive = false; };
  }, [wantsTiktok, creator, creatorError, call]);

  const looking = items.some(i => !sources[i.key] || sources[i.key].kind === 'loading');
  const textIssue = chosen.flatMap(c => c.targets.map(t => { const v = textOf(c.item, t); return captionIssue(t, v.caption) ?? (!v.title.trim() ? `Falta o título para ${names[t]}.` : null); })).find(Boolean) ?? null;
  const settingsIssue = uses('youtube') && !youtube.madeForKids ? 'Diga se o vídeo do YouTube é feito para crianças.'
    : wantsTiktok && creatorError ? 'O TikTok não respondeu. Tire o TikTok da seleção ou tente de novo.'
    : wantsTiktok && !creator ? 'Aguarde as opções da conta TikTok.' : wantsTiktok && !tiktok.privacy ? 'Escolha quem pode ver no TikTok.' : null;
  const times = republishTimes(Date.parse(start), chosen.length, every);
  const whenIssue = !mode ? 'Escolha publicar agora, agendar ou deixar em rascunho.' : mode === 'schedule' ? scheduleIssue(times, now) : null;
  const consentIssue = wantsTiktok && mode !== 'draft' && !tiktok.consent ? 'Autorize o envio ao TikTok.' : null;
  const issue = step === 0 ? (!total ? (looking ? 'Procurando os arquivos…' : 'Escolha pelo menos uma rede.') : null) : step === 1 ? textIssue ?? settingsIssue : whenIssue ?? consentIssue;
  const finished = Object.keys(results).length > 0 && !sending;
  const selected = chosen[Math.min(current, chosen.length - 1)], shown = selected ? (network && selected.targets.includes(network) ? network : selected.targets[0]) : null;

  async function send() {
    setSending(true); setError(''); setNow(Date.now());
    for (const [index, { item, targets }] of chosen.entries()) {
      const source = sources[item.key];
      if (Array.isArray(results[item.key]) || !source || source.kind === 'loading' || source.kind === 'missing') continue;
      try {
        const r = await call({ action: 'republish', origin: item.origin, ...(source.kind === 'video' ? { mediaId: source.mediaId } : {}), mode,
          ...(mode === 'schedule' ? { scheduledFor: new Date(times[index]).toISOString() } : {}), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          networks: targets.map(target => ({ target, ...textOf(item, target) })),
          ...(targets.includes('youtube') ? { youtube: { privacy: youtube.privacy, madeForKids: youtube.madeForKids === 'yes', synthetic: youtube.synthetic, paidPromotion: false, categoryId: '22' } } : {}),
          ...(targets.includes('tiktok') ? { tiktok: { privacy: tiktok.privacy, comments: tiktok.comments, duet: false, stitch: false, ownBrand: false, branded: false, consent: tiktok.consent, isAigc: tiktok.isAigc, accountId: creator?.accountId } } : {}) });
        setResults(s => ({ ...s, [item.key]: r.results }));
      } catch (e) { setResults(s => ({ ...s, [item.key]: e instanceof Error ? e.message : 'Não foi possível preparar este conteúdo.' })); }
    }
    setSending(false); onDone();
  }
  const Thumb = ({ item }: { item: RepublishItem }) => <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400">{item.thumb ? <img src={item.thumb} alt="" className="h-full w-full object-cover"/> : <Film size={20}/>}</span>;

  return <Dialog.Root open onOpenChange={open => { if (!open && !sending) onClose(); }}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50"/>
    <Dialog.Content onInteractOutside={e => e.preventDefault()} className="fixed left-1/2 top-1/2 z-50 flex max-h-[94dvh] w-[calc(100%-1rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl bg-white text-slate-900 shadow-2xl">
      <div className="border-b border-slate-200 p-4 sm:p-5"><Dialog.Title className="pr-10 text-lg font-semibold">Publicar nas redes que faltam</Dialog.Title>
        <Dialog.Description className="mt-1 text-sm text-slate-600">{items.length === 1 ? 'O que já está publicado continua como está.' : `${items.length} conteúdos. O que já está publicado continua como está.`}</Dialog.Description>
        <Dialog.Close aria-label="Fechar" disabled={sending} className="absolute right-4 top-4 rounded-lg p-2 hover:bg-slate-100"><X size={20}/></Dialog.Close>
        <ol className="mt-4 grid grid-cols-3 gap-2">{steps.map((name, i) => <li key={name} aria-current={i === step ? 'step' : undefined} className={`rounded-lg border-b-4 px-3 py-2 text-sm font-medium ${i === step ? 'border-blue-600 bg-blue-50 text-blue-800' : i < step ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>{i + 1}. {name}</li>)}</ol>
      </div>
      <div key={`${step}:${sending || finished}`} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {(sending || finished) ? <ul className="space-y-3">{chosen.map(({ item, targets }) => { const r = results[item.key]; return <li key={item.key} className="rounded-xl border border-slate-200 p-3"><div className="flex items-center gap-3"><Thumb item={item}/><strong className="line-clamp-2 min-w-0 flex-1 text-sm">{item.title}</strong>{!r && <Loader2 size={18} className="animate-spin text-blue-600"/>}</div>
          {typeof r === 'string' ? <p className="mt-2 text-sm text-red-800">{r}</p> : <ul className="mt-2 space-y-1">{(r ?? targets.map(target => ({ target, state: 'waiting', message: 'Aguardando…' }))).map(x => <li key={x.target} className="flex items-start gap-2 text-sm"><SocialBrandMark brand={x.target} size={16}/><span className="font-medium">{names[x.target]}</span><span className={x.state === 'failed' || x.message.startsWith('Ficou em rascunho') ? 'text-red-800' : x.state === 'skipped' ? 'text-amber-800' : 'text-slate-600'}>{x.message}</span></li>)}</ul>}</li>; })}</ul>
        : step === 0 ? items.map(item => { const source = sources[item.key], list = options[item.key] ?? []; return <section key={item.key} className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-start gap-3"><Thumb item={item}/><div className="min-w-0 flex-1"><h3 className="line-clamp-2 text-sm font-semibold">{item.title}</h3>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">Já está em {item.published.map(t => <span key={t} className="inline-flex items-center gap-1"><SocialBrandMark brand={t} size={14}/>{label(t)}</span>)}</p>
              {source && source.kind !== 'loading' && source.kind !== 'missing' && <p className="mt-1 text-xs text-slate-600">{source.from}{source.kind === 'video' ? ` · ${videoDescription(source.check)}` : source.kind === 'carousel' ? ` · ${source.items.length} mídias` : ''}</p>}</div></div>
            {(!source || source.kind === 'loading') && <p role="status" className="mt-3 flex items-center gap-2 text-sm text-slate-600"><Loader2 size={16} className="animate-spin"/>Buscando o arquivo e conferindo as medidas…</p>}
            {source?.kind === 'missing' && <div className="mt-3 space-y-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950"><p>{source.message}</p>
              {item.similar.filter(s => s.reference && ['instagram', 'facebook', 'threads'].includes(s.network)).map(s => <button key={`${s.network}:${s.reference!.id}`} type="button" className={plain} onClick={() => void find(item.key, { origin: [s.reference] })}><SocialBrandMark brand={s.network} size={16}/>Usar o vídeo do {label(s.network)} de {day(s.date)}, que tem o mesmo texto</button>)}
              {library.length > 0 && <label className="block">Escolher da biblioteca<select className={field} value="" onChange={e => { if (e.target.value) void find(item.key, { mediaId: e.target.value }); }}><option value="">Selecione o vídeo</option>{library.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}</select></label>}
              {uploads ? uploading === item.key ? <SocialVideoUpload shell={shell} companyId={companyId} canManage onReady={async id => { setUploading(null); await find(item.key, { mediaId: id }); }}/> : <button type="button" className={strong} style={white} onClick={() => setUploading(item.key)}>Enviar o vídeo do computador</button> : <p>Também dá para enviar o vídeo na Biblioteca e voltar aqui.</p>}</div>}
            {list.length > 0 && <ul className="mt-3 grid gap-2 sm:grid-cols-2">{list.filter(o => o.state !== 'published').map(o => { const on = isOn(item, o), twin = item.similar.find(s => s.network === o.target); return <li key={o.target}><label className={`flex h-full items-start gap-3 rounded-lg border p-3 text-sm ${o.state === 'blocked' ? 'border-slate-200 bg-slate-50 text-slate-500' : on ? 'cursor-pointer border-blue-600 bg-blue-50' : 'cursor-pointer border-slate-300'}`}>
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600" checked={on} disabled={o.state === 'blocked'} onChange={e => setToggled(t => ({ ...t, [`${item.key}:${o.target}`]: e.target.checked }))}/><SocialBrandMark brand={o.target} size={18}/>
                <span className="min-w-0"><strong className="block">{names[o.target]}</strong><span className="block text-xs leading-5">{o.note}</span>{o.state === 'ready' && twin && <span className="mt-1 flex gap-1 text-xs leading-5 text-amber-900"><AlertTriangle size={14} className="mt-0.5 shrink-0"/>Já há um post com o mesmo texto aqui, de {day(twin.date)}. Marque só se quiser repetir.</span>}</span></label></li>; })}</ul>}
          </section>; })
        : step === 1 && selected && shown ? <>
            {chosen.length > 1 && <div className="flex items-center justify-between gap-3"><button type="button" className={plain} disabled={current === 0} onClick={() => setCurrent(c => c - 1)}><ArrowLeft size={16}/>Anterior</button><span className="text-sm font-medium">Conteúdo {Math.min(current, chosen.length - 1) + 1} de {chosen.length}</span><button type="button" className={plain} disabled={current >= chosen.length - 1} onClick={() => setCurrent(c => c + 1)}>Próximo<ArrowRight size={16}/></button></div>}
            <section className="rounded-xl border border-slate-200 p-4"><div className="flex items-center gap-3"><Thumb item={selected.item}/><h3 className="line-clamp-2 min-w-0 text-sm font-semibold">{selected.item.title}</h3></div>
              <div role="tablist" aria-label="Rede do texto" className="mt-3 flex flex-wrap gap-2">{selected.targets.map(t => <button key={t} type="button" role="tab" aria-selected={t === shown} onClick={() => setNetwork(t)} className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${t === shown ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-300 text-slate-700'}`}><SocialBrandMark brand={t} size={16}/>{names[t]}</button>)}</div>
              {(shown === 'youtube' || shown === 'linkedin') && <label className="mt-3 block text-sm font-medium">Título<input className={field} maxLength={100} value={textOf(selected.item, shown).title} onChange={e => setText(selected.item, shown, { title: e.target.value.replace(/[<>]/g, '') })}/></label>}
              <label className="mt-3 block text-sm font-medium">{shown === 'youtube' ? 'Descrição' : 'Legenda'} no {names[shown]}<textarea rows={7} className={field} value={textOf(selected.item, shown).caption} onChange={e => setText(selected.item, shown, { caption: e.target.value })}/></label>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs"><span className={captionIssue(shown, textOf(selected.item, shown).caption) ? 'text-red-700' : 'text-slate-500'}>{captionIssue(shown, textOf(selected.item, shown).caption) ?? `${textOf(selected.item, shown).caption.length} caracteres${textOf(selected.item, shown).caption !== selected.item.caption && !texts[`${selected.item.key}:${shown}`] ? ' · encurtada para caber nesta rede' : ''}`}</span>
                {selected.targets.length > 1 && <button type="button" className={plain} onClick={() => { const caption = textOf(selected.item, shown).caption; for (const t of selected.targets) if (t !== shown) setText(selected.item, t, { caption: adaptCaption(t, caption) }); }}>Usar este texto nas outras redes</button>}</div></section>
            {uses('youtube') && <section className="rounded-xl border border-slate-200 p-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><SocialBrandMark brand="youtube" size={18}/>YouTube</h3><div className="mt-2 grid gap-3 sm:grid-cols-2"><label className="text-sm">Quem pode ver<select className={field} value={youtube.privacy} onChange={e => setYoutube(y => ({ ...y, privacy: e.target.value }))}><option value="public">Público</option><option value="unlisted">Não listado</option><option value="private">Privado</option></select></label><label className="text-sm">Feito para crianças?<select className={field} value={youtube.madeForKids} onChange={e => setYoutube(y => ({ ...y, madeForKids: e.target.value }))}><option value="">Escolha</option><option value="no">Não</option><option value="yes">Sim</option></select></label></div><label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-blue-600" checked={youtube.synthetic} onChange={e => setYoutube(y => ({ ...y, synthetic: e.target.checked }))}/>Tem cenas realistas feitas ou alteradas com IA</label></section>}
            {wantsTiktok && <section className="rounded-xl border border-slate-200 p-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><SocialBrandMark brand="tiktok" size={18}/>TikTok{creator ? ` · ${creator.info.creator_nickname || creator.info.creator_username}` : ''}</h3>
              {creatorError ? <div className="mt-2 text-sm text-red-800"><p>{creatorError}</p><button type="button" className={`${plain} mt-2`} onClick={() => setCreatorError('')}>Tentar de novo</button></div> : !creator ? <p className="mt-2 text-sm text-slate-600">Consultando a conta…</p> : <><label className="mt-2 block text-sm">Quem pode ver<select className={field} value={tiktok.privacy} onChange={e => setTiktok(t => ({ ...t, privacy: e.target.value, consent: false }))}><option value="">Escolha</option>{creator.info.privacy_level_options.map(p => <option key={p} value={p}>{tiktokPrivacy[p] ?? p}</option>)}</select></label>{creator.info.privateOnlyUntilAudit && <p className="mt-1 text-xs text-amber-900">Até o TikTok liberar o aplicativo, os envios ficam visíveis só para você.</p>}
                <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-blue-600" disabled={creator.info.comment_disabled} checked={tiktok.comments} onChange={e => setTiktok(t => ({ ...t, comments: e.target.checked, consent: false }))}/>Permitir comentários</label><label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-blue-600" checked={tiktok.isAigc} onChange={e => setTiktok(t => ({ ...t, isAigc: e.target.checked, consent: false }))}/>Conteúdo gerado por IA</label></>}</section>}
          </>
        : <>
            <div role="radiogroup" aria-label="Quando publicar" className="grid gap-2 sm:grid-cols-3">{([['now', 'Publicar agora', 'Entra na fila e sai em alguns minutos.'], ['schedule', 'Agendar', 'Você escolhe o dia, a hora e o intervalo.'], ['draft', 'Deixar em rascunho', 'Nada é enviado às redes.']] as const).map(([id, name, text]) => <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => { setMode(id); setNow(Date.now()); }} className={`rounded-xl border-2 p-4 text-left ${mode === id ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-400'}`}><strong className="block text-sm">{name}</strong><span className="mt-1 block text-xs text-slate-600">{text}</span></button>)}</div>
            {mode === 'schedule' && <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">{chosen.length > 1 ? 'Primeira publicação' : 'Dia e hora'}<input type="datetime-local" className={field} value={start} onChange={e => { setStart(e.target.value); setNow(Date.now()); }}/></label>{chosen.length > 1 && <label className="text-sm font-medium">Intervalo entre os conteúdos<select className={field} value={every} onChange={e => setEvery(Number(e.target.value))}>{intervals.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select></label>}</div>}
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">{chosen.map(({ item, targets }, i) => <li key={item.key} className="flex flex-wrap items-center gap-3 p-3 text-sm"><span className="line-clamp-1 min-w-0 flex-1 basis-48 font-medium">{item.title}</span><span className="flex gap-1">{targets.map(t => <SocialBrandMark key={t} brand={t} size={18}/>)}</span><span className="w-full text-xs text-slate-600 sm:w-44 sm:text-right">{mode === 'schedule' ? Number.isFinite(times[i]) ? moment(times[i]) : '—' : mode === 'draft' ? 'Rascunho' : mode === 'now' ? 'Agora' : ''}</span></li>)}</ul>
            {wantsTiktok && mode !== 'draft' && <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600" checked={tiktok.consent} onChange={e => setTiktok(t => ({ ...t, consent: e.target.checked }))}/><span>Autorizo o envio destes conteúdos ao TikTok e concordo com a <a className="font-medium text-blue-700 underline" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">confirmação de uso de música</a>.</span></label>}
          </>}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 p-4">
        {finished ? <>{chosen.some(c => typeof results[c.item.key] === 'string') && <button type="button" className={plain} onClick={() => void send()}>Tentar de novo os que faltaram</button>}<button type="button" className={strong} style={white} onClick={onClose}><Check size={16}/>Concluir</button></>
        : <>{issue && <p role="status" className="mr-auto text-sm text-slate-600">{issue}</p>}{step > 0 && <button type="button" className={plain} disabled={sending} onClick={() => setStep(s => s - 1)}><ArrowLeft size={16}/>Voltar</button>}
          {step < 2 ? <button type="button" className={strong} style={white} disabled={Boolean(issue)} onClick={() => setStep(s => s + 1)}>Continuar<ArrowRight size={16}/></button>
          : <button type="button" className={strong} style={white} disabled={Boolean(issue) || sending} onClick={() => void send()}>{sending ? <><Loader2 size={16} className="animate-spin"/>Preparando…</> : `${mode === 'draft' ? 'Salvar' : mode === 'schedule' ? 'Agendar' : 'Publicar agora'}${mode === 'draft' ? ` ${total} ${total === 1 ? 'rascunho' : 'rascunhos'}` : ` ${total} ${total === 1 ? 'publicação' : 'publicações'}`}`}</button>}</>}
      </div>
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
