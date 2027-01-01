'use client';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, Film, Image as ImageIcon, ImagePlus, Loader2 } from 'lucide-react';
import type { SocialShell } from '@/lib/social/policy';
import type { Target } from '@/lib/social/publishing-policy';
import { inviteExtra, inviteLabel, type ContentLink } from '@/lib/social/republish-invite';
import { extraLimits, type WhatsappExtra, type WhatsappFile } from '@/lib/social/whatsapp-extra';
import { SocialBrandMark } from './social-brand-marks';
import { WhatsappExtraEditor, WhatsappPreview, type WhatsappPlaces } from './whatsapp-places';

export type Cover = { id: string; url: string };
/** What the owner chose, the same for every content of this round. Only the cover belongs to one content. */
export type InviteDraft = { show?: 'cover' | 'text' | 'file'; along?: 'link' | 'other'; networks?: Target[]; labels?: Partial<Record<Target, string>> };
/** The choices for one content: the post calls people to the network, unless the owner says otherwise. */
export function inviteAt(draft: InviteDraft, links: ContentLink[], must: boolean, photo: boolean) {
  const show = photo ? draft.show === 'text' ? 'text' as const : 'file' as const : draft.show === 'file' && must ? 'cover' as const : draft.show ?? (links.length ? 'cover' as const : must ? 'cover' as const : 'file' as const);
  const picked = links.filter(l => draft.networks?.includes(l.network)).slice(0, extraLimits.buttons);
  return { show, along: !links.length ? 'other' as const : draft.along ?? 'link' as const, to: picked.length ? picked : links.slice(0, 1), labels: draft.labels ?? {} };
}
const chip = (on: boolean) => `inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium ${on ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`;

/** What goes to the groups and channels, and what goes with it. */
export function WhatsappInviteEditor({ shell, companyId, draft, onDraft, links, must, photo, files, cover, onCover, readCover, extra, onExtra, places, toChannel, text, place }: {
  shell: SocialShell; companyId: string; draft: InviteDraft; onDraft: (v: InviteDraft) => void; links: ContentLink[]; /** The video itself cannot go. */ must: boolean; photo: boolean; files: WhatsappFile[];
  cover?: Cover; onCover: (c: Cover) => void; readCover: () => Promise<Cover>; extra?: WhatsappExtra; onExtra: (v: WhatsappExtra | undefined) => void; places: WhatsappPlaces; toChannel: boolean; text: string; place?: string;
}) {
  const v = inviteAt(draft, links, must, photo), put = (patch: InviteDraft) => onDraft({ ...draft, ...patch }), [busy, setBusy] = useState(false), [error, setError] = useState(''), asked = useRef(false);
  const run = async (work: () => Promise<Cover>) => { setBusy(true); setError(''); try { onCover(await work()); } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível preparar a capa.'); } finally { setBusy(false); } };
  const wanted = v.show === 'cover' && !cover, start = useRef(() => run(readCover));
  useEffect(() => { if (!wanted || asked.current) return; asked.current = true; void start.current(); }, [wanted]);
  const upload = (file: File) => run(async () => {
    const form = new FormData(); form.set('file', file); form.set('keepFile', 'false');
    const r = await fetch(`/api/dashboard/meta-organic/media?companyId=${encodeURIComponent(companyId)}&shell=${shell}`, { method: 'POST', body: form }), b = await r.json().catch(() => ({}));
    if (!r.ok || !b.media) throw Error(b.error ?? 'Não foi possível enviar a imagem.');
    return { id: b.media.id, url: b.media.storageUrl };
  });
  const shows = photo ? [['file', files.length > 1 ? 'Fotos' : 'Foto', ImageIcon], ['text', 'Só texto', FileText]] as const : [['cover', 'Capa', ImageIcon], ['text', 'Só texto', FileText], ...(must ? [] : [['file', 'Vídeo', Film]] as const)] as const;
  const flip = (n: Target) => { const now = v.to.map(l => l.network), next = now.includes(n) ? now.filter(x => x !== n) : [...now, n].slice(-extraLimits.buttons); if (next.length) put({ networks: next }); };
  const linkBody = <div className="space-y-1.5"><div role="group" aria-label="Para onde o botão leva" className="flex flex-wrap gap-1.5">{links.map(l => { const on = v.to.some(x => x.network === l.network); return <button key={l.network} type="button" aria-pressed={on} title={inviteLabel(l.network)} aria-label={inviteLabel(l.network)} onClick={() => flip(l.network)} className={`rounded-lg border p-1.5 ${on ? 'border-blue-600 bg-blue-50' : 'border-slate-300 bg-white opacity-60'}`}><SocialBrandMark brand={l.network} size={20}/></button>; })}</div>
    {v.to.map(l => <div key={l.network} className="flex items-center gap-2"><SocialBrandMark brand={l.network} size={18}/><input aria-label={`Texto do botão do ${l.network}`} className="min-h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm" maxLength={extraLimits.buttonLabel} value={v.labels[l.network] ?? inviteLabel(l.network)} onChange={e => put({ labels: { ...v.labels, [l.network]: e.target.value } })}/><a href={l.url} target="_blank" rel="noreferrer" aria-label="Conferir o link" title="Conferir o link" className="shrink-0 rounded-lg p-2 text-blue-700 hover:bg-blue-50"><ExternalLink size={16}/></a></div>)}
    <p className="text-xs text-slate-600">O botão abre esta publicação na rede. Você vê quantas pessoas clicaram.</p></div>;
  return <div className="grid gap-3 border-t border-slate-200 pt-3 md:grid-cols-[minmax(0,1fr)_17rem]"><div className="min-w-0 space-y-3">
    <div><h4 className="text-sm font-semibold">O que vai nos grupos</h4><div role="radiogroup" aria-label="O que vai nos grupos" className="mt-1.5 flex flex-wrap gap-1.5">{shows.map(([id, name, Icon]) => <button key={id} type="button" role="radio" aria-checked={v.show === id} className={chip(v.show === id)} onClick={() => put({ show: id })}><Icon size={15}/>{name}</button>)}</div>
      {v.show === 'cover' && <div className="mt-2 flex flex-wrap items-center gap-2"><label className={`${chip(false)} cursor-pointer`}>{busy ? <Loader2 size={15} className="animate-spin"/> : <ImagePlus size={15}/>}{busy ? 'Preparando a capa…' : cover ? 'Trocar a capa' : 'Enviar uma capa'}<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }}/></label>{error && <p role="alert" className="text-xs text-amber-800">{error}</p>}</div>}</div>
    <div><h4 className="mb-1.5 text-sm font-semibold">O que acompanha</h4><WhatsappExtraEditor value={extra} places={places} toChannel={toChannel} onChange={x => { put({ along: 'other' }); onExtra(x); }} link={links.length ? { on: v.along === 'link', choose: () => put({ along: 'link' }), body: linkBody } : undefined}/></div>
  </div><WhatsappPreview text={text} place={place ?? 'Grupo'} files={v.show === 'text' ? [] : v.show === 'cover' ? cover ? [{ url: cover.url, type: 'image' }] : [] : files} extra={v.along === 'link' ? inviteExtra(v.to, v.labels) : extra}/></div>;
}
