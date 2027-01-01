'use client';
/* eslint-disable @next/next/no-img-element -- previews use the company's own public files */
import { PickMark, pickBlock, pickInput } from './pick-mark';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Copy, ExternalLink, List, ListChecks, Loader2, MessageCircle, MousePointerClick, Phone, Plus, RefreshCw, Reply, Search, X } from 'lucide-react';
import type { WhatsappPublishingOverview, WhatsappPublishingTarget } from '@/lib/social/whatsapp-delivery';
import type { SocialShell } from '@/lib/social/policy';
import { WhatsAppFormatted } from './meta-whatsapp-message';
import { buttonNames, channelAccepts, extraLimits, parseWhatsappExtra, type WhatsappButton, type WhatsappChoice, type WhatsappExtra } from '@/lib/social/whatsapp-extra';

const field = 'min-h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 placeholder:text-slate-400';
const small = 'inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const tabStyle = (on: boolean) => on ? { backgroundColor: '#2F5BEA', color: '#FFFFFF' } : undefined;
const tabClass = (on: boolean) => `inline-flex min-h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${on ? '' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`;

export type WhatsappPlaces = ReturnType<typeof useWhatsappPlaces>;
/** Every connected number with its groups and channels. An agent switched on is not needed to publish. */
export function useWhatsappPlaces({ shell, companyId, active, known }: { shell: SocialShell; companyId: string; active: boolean; known?: WhatsappPublishingOverview }) {
  const [loaded, setLoaded] = useState<WhatsappPublishingOverview | null>(null), [fresh, setFresh] = useState<Record<string, WhatsappPublishingTarget[]>>({});
  const [reading, setReading] = useState<string[]>([]), [notice, setNotice] = useState('');
  const asked = useRef(new Set<string>()), overview = known ?? loaded;
  const instances = useMemo(() => overview?.instances ?? [], [overview]);
  useEffect(() => {
    if (!active || known || loaded) return;
    const stop = new AbortController();
    void fetch(`/api/dashboard/social/whatsapp-share?shell=${shell}&companyId=${encodeURIComponent(companyId)}`, { cache: 'no-store', signal: stop.signal })
      .then(async r => { const b = await r.json(); if (!r.ok) throw Error(b.error); setLoaded(b.whatsapp); }).catch(e => { if (!stop.signal.aborted) setNotice(e instanceof Error && e.message ? e.message : 'Não foi possível carregar os números.'); });
    return () => stop.abort();
  }, [active, known, loaded, shell, companyId]);
  const read = useCallback(async (id: string) => {
    setReading(l => [...l, id]);
    try {
      const r = await fetch('/api/dashboard/social/whatsapp-targets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shell, companyId, instanceId: id }) }), b = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(b.error ?? 'Não foi possível buscar os grupos de um dos números.');
      setFresh(f => ({ ...f, [id]: b.targets ?? [] })); if (b.warnings?.length) setNotice(b.warnings[0]);
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Não foi possível atualizar a lista agora.'); }
    finally { setReading(l => l.filter(x => x !== id)); }
  }, [shell, companyId]);
  useEffect(() => {
    if (!active) return;
    const missing = instances.filter(i => !asked.current.has(i.id)); for (const i of missing) asked.current.add(i.id);
    // Two at a time: many numbers do not weigh on the panel.
    void (async () => { for (let i = 0; i < missing.length; i += 2) await Promise.all(missing.slice(i, i + 2).map(n => read(n.id))); })();
  }, [active, instances, read]);
  const targets = useMemo(() => instances.flatMap(i => fresh[i.id] ?? (overview?.targets ?? []).filter(t => t.instanceId === i.id)), [instances, overview, fresh]);
  return { instances, targets, ready: Boolean(overview), reading: reading.length > 0, notice, refresh: () => { setNotice(''); for (const i of instances) void read(i.id); } };
}

/** WhatsApp picture links expire: the next one is tried, and the first letter is always there. */
function NumberPhoto({ name, photos = [] }: { name: string; photos?: string[] }) {
  const [failed, setFailed] = useState<string[]>([]), url = photos.find(p => !failed.includes(p));
  return <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800">{url ? <img src={url} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={() => setFailed(list => [...list, url])}/> : name.trim().charAt(0).toUpperCase()}</span>;
}
/** 5547988577996 → (47) 98857-7996 */
const phoneText = (phone: string) => { const d = phone.replace(/\D/g, ''), m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : phone; };

type Tab = 'status' | 'group' | 'newsletter';
const tabNames: Record<Tab, string> = { status: 'Status', group: 'Grupos', newsletter: 'Canais' };
/** Status, groups and channels of all the numbers, in three tabs. */
export function WhatsappPlacePicker({ places, value, onChange, tabs = ['status', 'group', 'newsletter'], shell }: { places: WhatsappPlaces; value: WhatsappChoice; onChange: (v: WhatsappChoice) => void; tabs?: readonly Tab[]; shell: SocialShell }) {
  const [wanted, setTab] = useState<Tab | null>(null), [search, setSearch] = useState(''), [number, setNumber] = useState('');
  const { instances, targets } = places, status = value.statusIds ?? [], groups = value.targetIds ?? [], channels = value.channelIds ?? [];
  const count: Record<Tab, number> = { status: status.length, group: groups.length, newsletter: channels.length };
  const tab = wanted && tabs.includes(wanted) ? wanted : tabs.find(t => count[t]) ?? tabs[0];
  if (places.ready && !instances.length) return <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Nenhum WhatsApp conectado. <Link className="font-semibold underline" href={shell === 'admin' ? '/admin/whatsapp/agentes' : '/dashboard/whatsapp'}>Conectar um número</Link></p>;
  if (!places.ready) return <p role="status" className="flex items-center gap-2 text-sm text-slate-600">{places.notice || <><Loader2 size={15} className="animate-spin"/>Buscando os números…</>}</p>;
  const key = tab === 'group' ? 'targetIds' : 'channelIds', picked = tab === 'group' ? groups : channels, names = Object.fromEntries(instances.map(i => [i.id, i.label]));
  const all = tab === 'status' ? [] : targets.filter(t => t.type === tab), text = search.trim().toLocaleLowerCase('pt-BR');
  const shown = all.filter(t => (!number || t.instanceId === number) && (!text || t.name.toLocaleLowerCase('pt-BR').includes(text)));
  const set = (ids: string[]) => onChange({ ...value, [key]: [...new Set(ids)].slice(0, extraLimits.places) });
  const twice = (t: WhatsappPublishingTarget) => targets.some(o => o.id !== t.id && o.jid === t.jid && picked.includes(o.id));
  return <div className="space-y-2.5">
    <div className="flex flex-wrap items-center gap-1.5"><div role="tablist" aria-label="Onde publicar no WhatsApp" className="flex flex-wrap gap-1.5">{tabs.map(t => <button key={t} type="button" role="tab" aria-selected={t === tab} className={tabClass(t === tab)} style={tabStyle(t === tab)} onClick={() => { setTab(t); setSearch(''); }}>{tabNames[t]}{count[t] > 0 && <span className={`rounded-full px-1.5 text-[11px] ${t === tab ? 'bg-white/25' : 'bg-blue-100 text-blue-800'}`}>{count[t]}</span>}</button>)}</div>
      <button type="button" className={`${small} ml-auto`} disabled={places.reading} onClick={places.refresh} aria-label="Atualizar grupos e canais"><RefreshCw size={13} className={places.reading ? 'animate-spin' : ''}/>{places.reading ? 'Buscando…' : 'Atualizar'}</button></div>
    {tab === 'status' ? <ul className="grid gap-1.5 sm:grid-cols-2">{instances.map(i => { const on = status.includes(i.id); return <li key={i.id}><label className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 text-sm ${pickBlock(on)}`}><input type="checkbox" className={pickInput} checked={on} onChange={() => onChange({ ...value, statusIds: on ? status.filter(x => x !== i.id) : [...status, i.id] })}/><NumberPhoto name={i.label} photos={i.photos}/><span className="min-w-0"><span className="block truncate font-medium">{i.label}</span>{i.phoneNumber && <span className="block text-xs text-slate-500">{phoneText(i.phoneNumber)}</span>}</span><PickMark on={on}/></label></li>; })}</ul>
      : !all.length ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{places.reading ? 'Buscando nos números conectados…' : tab === 'group' ? 'Nenhum grupo encontrado nestes números.' : 'Nenhum canal administrado por estes números.'}</p> : <>
        <div className="flex flex-wrap items-center gap-1.5">
          {instances.length > 1 && <select aria-label="Número" className={`${field} sm:w-52`} value={number} onChange={e => setNumber(e.target.value)}><option value="">Todos os números</option>{instances.map(i => <option key={i.id} value={i.id}>{i.label}</option>)}</select>}
          {all.length > 6 && <label className="relative min-w-0 flex-1 basis-40"><span className="sr-only">Buscar</span><Search size={14} className="absolute left-2.5 top-2.5 text-slate-400"/><input className={`${field} pl-8`} value={search} placeholder="Buscar" onChange={e => setSearch(e.target.value)}/></label>}
          <button type="button" className={small} onClick={() => set([...picked, ...shown.filter(t => !twice(t)).map(t => t.id)])}>Marcar todos</button>{picked.length > 0 && <button type="button" className={small} onClick={() => set([])}>Limpar</button>}
        </div>
        <ul className="grid max-h-56 gap-1.5 overflow-y-auto sm:grid-cols-2">{shown.map(t => { const on = picked.includes(t.id), repeated = !on && twice(t); return <li key={t.id}><label className={`flex h-full cursor-pointer items-center  gap-2.5 rounded-lg border px-2.5 py-1.5 text-sm ${pickBlock(on)}`}><input type="checkbox" className={pickInput} checked={on} onChange={() => set(on ? picked.filter(x => x !== t.id) : [...picked, t.id])}/><span className="min-w-0"><span className="block truncate font-medium">{t.name}</span><span className={`block truncate text-xs ${repeated ? 'text-amber-800' : 'text-slate-500'}`}>{repeated ? 'Já marcado por outro número' : [instances.length > 1 ? names[t.instanceId] : '', t.participantCount ? `${t.participantCount} pessoas` : ''].filter(Boolean).join(' · ') || (tab === 'group' ? 'Grupo' : 'Canal')}</span></span><PickMark on={on}/></label></li>; })}</ul>
        {!shown.length && <p className="text-sm text-slate-600">Nada encontrado.</p>}</>}
    {places.notice && <p className="text-xs text-amber-800">{places.notice}</p>}
  </div>;
}

/** Why it cannot go yet, in words for the owner; null when it is ready. */
export function extraIssue(extra: WhatsappExtra | undefined, toChannel = false): string | null {
  try { parseWhatsappExtra(extra); } catch (e) { return e instanceof Error ? e.message : 'Confira os botões.'; }
  return toChannel && !channelAccepts(extra) ? 'No canal só entra botão de link. Tire o canal ou troque por um link.' : null;
}
const kinds = [['none', 'Sem botão', X], ['buttons', 'Botões', MousePointerClick], ['list', 'Lista', List], ['poll', 'Pesquisa', ListChecks]] as const;
const icons = { link: ExternalLink, reply: Reply, call: Phone, copy: Copy };
const valueHints: Record<WhatsappButton['type'], string> = { link: 'https://seusite.com.br', reply: '', call: 'Telefone com DDD', copy: 'Código que será copiado' };
/** Buttons, a list or a poll that goes with the post in the groups. */
export function WhatsappExtraEditor({ value: written, onChange, places, toChannel = false, link }: { /** The button that opens this very post on its network, when it has one. */ link?: { on: boolean; choose: () => void; body: ReactNode }; value?: WhatsappExtra; onChange: (v: WhatsappExtra | undefined) => void; places?: WhatsappPlaces; toChannel?: boolean }) {
  const value = link?.on ? undefined : written, kind = link?.on ? 'link' : value?.kind ?? 'none', issue = extraIssue(value, toChannel), phone = places?.instances.find(i => i.phoneNumber)?.phoneNumber?.replace(/\D/g, '');
  const choose = (k: typeof kinds[number][0]) => { if (k === kind) return; onChange(k === 'none' ? undefined : k === 'buttons' ? { kind: 'buttons', buttons: [{ type: 'link', label: 'Saiba mais', value: '' }] } : k === 'list' ? { kind: 'list', open: 'Ver opções', options: [{ title: '' }, { title: '' }] } : { kind: 'poll', question: '', options: ['', ''], many: false }); };
  const swap = <T,>(list: T[], i: number, v: T) => list.map((x, n) => n === i ? v : x);
  const remove = (label: string, onClick: () => void) => <button type="button" aria-label={label} className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700" onClick={onClick}><X size={15}/></button>;
  return <div className="space-y-2.5">
    <div role="radiogroup" aria-label="O que vai junto" className="flex flex-wrap gap-1.5">{link && <button type="button" role="radio" aria-checked={link.on} className={tabClass(link.on)} style={tabStyle(link.on)} onClick={link.choose}><ExternalLink size={13}/>Ver na rede</button>}{kinds.map(([id, name, Icon]) => <button key={id} type="button" role="radio" aria-checked={id === kind} className={tabClass(id === kind)} style={tabStyle(id === kind)} onClick={() => choose(id)}><Icon size={13}/>{name}</button>)}</div>
    {link?.on && link.body}
    {value?.kind === 'buttons' && <div className="space-y-2">{value.buttons.map((b, i) => { const put = (patch: Partial<WhatsappButton>) => onChange({ kind: 'buttons', buttons: swap(value.buttons, i, { ...b, ...patch }) }); return <div key={i} className="flex items-start gap-1.5 rounded-lg border border-slate-200 bg-white p-2"><div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,1.4fr)]">
        <select aria-label={`Tipo do botão ${i + 1}`} className={field} value={b.type} onChange={e => put({ type: e.target.value as WhatsappButton['type'], value: '' })}>{Object.entries(buttonNames).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        <input aria-label={`Texto do botão ${i + 1}`} className={field} maxLength={extraLimits.buttonLabel} placeholder="Texto do botão" value={b.label} onChange={e => put({ label: e.target.value })}/>
        {b.type === 'reply' ? <span className="self-center text-xs text-slate-500">A pessoa toca e você vê quem tocou.</span> : <input aria-label={`${buttonNames[b.type]}, botão ${i + 1}`} type={b.type === 'link' ? 'url' : b.type === 'call' ? 'tel' : 'text'} className={field} placeholder={valueHints[b.type]} value={b.value} onChange={e => put({ value: e.target.value })}/>}
      </div>{value.buttons.length > 1 && remove(`Tirar o botão ${i + 1}`, () => onChange({ kind: 'buttons', buttons: value.buttons.filter((_, n) => n !== i) }))}</div>; })}
      <div className="flex flex-wrap gap-1.5">{value.buttons.length < extraLimits.buttons && value.buttons[0].type !== 'copy' && <button type="button" className={small} onClick={() => onChange({ kind: 'buttons', buttons: [...value.buttons, { type: value.buttons[0].type === 'reply' ? 'reply' : 'link', label: '', value: '' }] })}><Plus size={13}/>Outro botão</button>}
        {phone && value.buttons.some(b => b.type === 'link' && !b.value) && <button type="button" className={small} onClick={() => { const i = value.buttons.findIndex(b => b.type === 'link' && !b.value); onChange({ kind: 'buttons', buttons: swap(value.buttons, i, { type: 'link', label: 'Chamar no WhatsApp', value: `https://wa.me/${phone}` }) }); }}><MessageCircle size={13}/>Chamar no meu WhatsApp</button>}</div></div>}
    {value?.kind === 'list' && <div className="space-y-1.5"><label className="block text-xs font-medium text-slate-700">Botão que abre a lista<input className={`${field} mt-1`} maxLength={extraLimits.buttonLabel} value={value.open} onChange={e => onChange({ ...value, open: e.target.value })}/></label>
      {value.options.map((o, i) => <div key={i} className="flex items-center gap-1.5"><div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-2"><input aria-label={`Opção ${i + 1}`} className={field} maxLength={extraLimits.listTitle} placeholder={`Opção ${i + 1}`} value={o.title} onChange={e => onChange({ ...value, options: swap(value.options, i, { ...o, title: e.target.value }) })}/><input aria-label={`Descrição da opção ${i + 1}`} className={field} maxLength={extraLimits.listNote} placeholder="Descrição, se quiser" value={o.note ?? ''} onChange={e => onChange({ ...value, options: swap(value.options, i, { ...o, note: e.target.value }) })}/></div>{value.options.length > 1 && remove(`Tirar a opção ${i + 1}`, () => onChange({ ...value, options: value.options.filter((_, n) => n !== i) }))}</div>)}
      {value.options.length < extraLimits.listOptions && <button type="button" className={small} onClick={() => onChange({ ...value, options: [...value.options, { title: '' }] })}><Plus size={13}/>Outra opção</button>}</div>}
    {value?.kind === 'poll' && <div className="space-y-1.5"><input aria-label="Pergunta da pesquisa" className={field} maxLength={extraLimits.question} placeholder="Qual é a pergunta?" value={value.question} onChange={e => onChange({ ...value, question: e.target.value })}/>
      {value.options.map((o, i) => <div key={i} className="flex items-center gap-1.5"><input aria-label={`Resposta ${i + 1}`} className={field} maxLength={extraLimits.pollOption} placeholder={`Resposta ${i + 1}`} value={o} onChange={e => onChange({ ...value, options: swap(value.options, i, e.target.value) })}/>{value.options.length > 2 && remove(`Tirar a resposta ${i + 1}`, () => onChange({ ...value, options: value.options.filter((_, n) => n !== i) }))}</div>)}
      <div className="flex flex-wrap items-center gap-1.5">{value.options.length < extraLimits.pollOptions && <button type="button" className={small} onClick={() => onChange({ ...value, options: [...value.options, ''] })}><Plus size={13}/>Outra resposta</button>}
        <label className={`${small} cursor-pointer`}><input type="checkbox" className="h-4 w-4 accent-blue-600" checked={value.many} onChange={e => onChange({ ...value, many: e.target.checked })}/>Pode marcar mais de uma</label></div></div>}
    {value && <p className={`text-xs ${issue ? 'text-amber-800' : 'text-slate-600'}`}>{issue ?? (value.kind === 'buttons' && value.buttons[0].type !== 'reply' ? value.buttons.some(b => b.type === 'link') ? 'Você vê quantas pessoas clicaram e quais já são seus contatos.' : 'O WhatsApp não conta os toques neste botão.' : 'Você vê quem respondeu e o que escolheu.')}</p>}
  </div>;
}

/** How the post looks in a group, on the phone. */
export function WhatsappPreview({ text, files, extra, place = 'Grupo' }: { text: string; files: { url: string; type: 'image' | 'video' }[]; extra?: WhatsappExtra; place?: string }) {
  const copyAlone = extra?.kind === 'buttons' && extra.buttons[0]?.type === 'copy', apart = Boolean(extra) && (extra!.kind === 'poll' ? Boolean(files.length || text.trim()) : files.length > 0 && (extra!.kind === 'list' || copyAlone));
  const actions = extra?.kind === 'buttons' ? extra.buttons.map((b, i) => { const Icon = icons[b.type]; return <span key={i} className="flex items-center justify-center gap-1.5 border-t border-slate-200 py-2 text-sm font-medium text-[#0B7FAB]"><Icon size={14}/>{b.label || 'Botão'}</span>; }) : extra?.kind === 'list' ? <span className="flex items-center justify-center gap-1.5 border-t border-slate-200 py-2 text-sm font-medium text-[#0B7FAB]"><List size={14}/>{extra.open || 'Ver opções'}</span> : null;
  const poll = extra?.kind === 'poll' && <div className="space-y-2 p-2.5"><p className="break-words text-sm font-semibold">{extra.question || 'Sua pergunta'}</p>{extra.options.map((o, i) => <span key={i} className="flex items-center gap-2 text-sm"><span className="h-4 w-4 shrink-0 rounded-full border-2 border-slate-400"/><span className="min-w-0 break-words">{o || `Resposta ${i + 1}`}</span></span>)}</div>;
  const bubble = 'overflow-hidden rounded-xl rounded-tl-sm bg-white text-slate-900 shadow-sm';
  return <div className="w-full max-w-xs overflow-hidden rounded-2xl border border-slate-300 bg-[#EFE7DD]"><p className="flex items-center gap-2 px-3 py-2 text-sm font-semibold" style={{ backgroundColor: '#075E54', color: '#FFFFFF' }}><MessageCircle size={16}/><span className="truncate">{place}</span></p><div className="space-y-2 p-3">
    {(files.length > 0 || text.trim() || (extra && extra.kind !== 'poll')) && <div className={bubble}>{files[0] && (files[0].type === 'video' ? <video src={files[0].url} muted playsInline preload="metadata" className="max-h-52 w-full bg-black object-contain"/> : <div className={files.length > 1 ? 'grid grid-cols-2 gap-0.5' : ''}>{files.slice(0, 4).map((f, i) => <span key={i} className="relative block"><img src={f.url} alt="" className={files.length > 1 ? 'h-24 w-full object-cover' : 'max-h-52 w-full object-cover'}/>{i === 3 && files.length > 4 && <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-semibold" style={{ color: '#FFFFFF' }}>+{files.length - 4}</span>}</span>)}</div>)}
      {(text.trim() || (extra && !apart && extra.kind !== 'poll')) && <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words p-2.5 text-sm">{text.trim() ? <WhatsAppFormatted text={text.trim()}/> : (extra?.kind === 'list' ? 'Toque para escolher.' : 'Toque no botão abaixo.')}</p>}{!apart && actions}</div>}
    {apart && actions && <div className={bubble}><p className="p-2.5 text-sm">{copyAlone ? 'Toque para copiar.' : `Toque em “${extra?.kind === 'list' ? extra.open : ''}” para escolher.`}</p>{actions}</div>}
    {poll && <div className={bubble}>{poll}</div>}
    {extra?.kind === 'list' && <ul className="rounded-xl bg-white p-2.5 text-sm">{extra.options.map((o, i) => <li key={i} className="flex items-start gap-2 py-1"><Check size={14} className="mt-0.5 shrink-0 text-slate-400"/><span className="min-w-0 break-words">{o.title || `Opção ${i + 1}`}{o.note && <span className="block text-xs text-slate-500">{o.note}</span>}</span></li>)}</ul>}
  </div></div>;
}
