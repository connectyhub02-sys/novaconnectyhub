'use client';
/* eslint-disable @next/next/no-img-element -- the company's own public files */
import { useState } from 'react';
import { Dialog } from 'radix-ui';
import { Archive, Loader2, Send, X } from 'lucide-react';
import type { ClientMetaOrganicPost } from '@/lib/meta/organic-publishing';
import { SocialBrandMark } from './social-brand-marks';

const names: Record<string, string> = { draft: 'Rascunho', review: 'Precisa de atenção', approved: 'Aprovada', scheduled: 'Agendada', publishing: 'Publicando', published: 'Publicada', archived: 'Arquivada' };
/** Everything a photo publication still accepts, without leaving the list. */
export function LegacyPostDialog({ post, companyId, canManage, onClose, onDone }: { post: ClientMetaOrganicPost; companyId: string; canManage: boolean; onClose: () => void; onDone: (message: string) => void }) {
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), open = post.status !== 'published' && post.status !== 'archived' && post.status !== 'publishing', future = Boolean(post.scheduledFor && Date.parse(post.scheduledFor) > new Date().getTime());
  async function act(steps: ('approve' | 'publish' | 'archive')[], message: string) {
    setBusy(steps[0]); setError('');
    try {
      for (const action of steps) { const r = await fetch(`/api/dashboard/meta-organic?companyId=${encodeURIComponent(companyId)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, itemId: post.id }) }), b = await r.json().catch(() => ({})); if (!r.ok) throw Error(b.error ?? 'Não foi possível concluir.'); if (b.result?.lastError) throw Error(b.result.lastError); }
      onDone(message);
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível concluir.'); setBusy(''); }
  }
  const button = 'inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold disabled:opacity-50';
  return <Dialog.Root open onOpenChange={v => { if (!v && !busy) onClose(); }}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50"/><Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-3 overflow-y-auto rounded-2xl bg-white p-4 text-slate-900 shadow-2xl sm:p-5">
    <Dialog.Title className="pr-10 text-base font-semibold">{post.title || 'Publicação'}</Dialog.Title><Dialog.Close aria-label="Fechar" disabled={Boolean(busy)} className="absolute right-3 top-3 rounded-lg p-2 hover:bg-slate-100"><X size={18}/></Dialog.Close>
    <Dialog.Description className="flex flex-wrap items-center gap-2 text-sm text-slate-600">{post.surfaces.map(s => <SocialBrandMark key={s} brand={s === 'facebook_page' ? 'facebook' : 'instagram'} size={18}/>)}{names[post.status] ?? post.status}{post.scheduledFor && ` · ${new Date(post.scheduledFor).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`}</Dialog.Description>
    {post.media.length > 0 && <div className="flex gap-2 overflow-x-auto">{post.media.map(m => m.type === 'video' ? <video key={m.url} src={m.url} controls preload="metadata" className="h-48 rounded-lg bg-black"/> : <img key={m.url} src={m.url} alt="" className="h-48 rounded-lg object-contain"/>)}</div>}
    {post.caption && <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-sm">{post.caption}</p>}
    {(error || post.lastError) && <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-sm text-red-800">{error || post.lastError}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      {canManage && open && <><button type="button" className={`${button} border border-slate-300`} disabled={Boolean(busy)} onClick={() => void act(['archive'], 'Publicação arquivada.')}>{busy === 'archive' ? <Loader2 size={15} className="animate-spin"/> : <Archive size={15}/>}Arquivar</button>
        {future && post.status !== 'scheduled' && post.status !== 'approved' && <button type="button" className={button} style={{ backgroundColor: '#2F5BEA', color: '#FFFFFF' }} disabled={Boolean(busy)} onClick={() => void act(['approve'], 'Publicação agendada.')}>Confirmar agendamento</button>}
        <button type="button" className={button} style={{ backgroundColor: '#16A34A', color: '#FFFFFF' }} disabled={Boolean(busy)} onClick={() => void act(post.status === 'approved' || post.status === 'scheduled' ? ['publish'] : ['approve', 'publish'], 'Publicação enviada.')}>{busy && busy !== 'archive' ? <Loader2 size={15} className="animate-spin"/> : <Send size={15}/>}Publicar agora</button></>}</div>
  </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
