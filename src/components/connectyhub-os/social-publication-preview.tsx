'use client';
/* eslint-disable @next/next/no-img-element -- Provider thumbnails expire. */
import { useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Play, VideoOff } from 'lucide-react';
import { publicationEmbed } from '@/lib/social/publication-preview';
import type { InsightDestination } from './social-post-insights';

export function SocialPublicationPreview({ destination }: { destination: InsightDestination }) {
  const [failed, setFailed] = useState<number[]>([]), [embedStarted, setEmbedStarted] = useState(false), [index, setIndex] = useState(0);
  // A carousel is browsed item by item, in the order it was published; each item can be a photo or a video.
  const items = destination.media, many = items.length > 1, at = Math.min(index, Math.max(0, items.length - 1)), item = items[at];
  const video = item?.type === 'video' && item.url ? item : undefined, image = item;
  const poster = image?.thumbnail || (image?.type === 'image' ? image.url : null) || undefined;
  const embed = many ? null : publicationEmbed(destination.network, destination.id);
  const direct = video && !failed.includes(at);
  const arrow = 'absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow disabled:opacity-30';
  return <div className="space-y-3">
    <div className="mx-auto w-full max-w-72 overflow-hidden rounded-[2.5rem] border-[7px] border-slate-900 bg-slate-950 shadow-xl">
      <div className="flex h-6 items-center justify-center"><span className="h-2 w-16 rounded-full bg-slate-700"/></div>
      <div className="relative flex aspect-[9/16] items-center justify-center overflow-hidden bg-black">
        {direct ? <video key={video.url} src={video.url!} poster={poster} className="h-full w-full object-contain" controls playsInline preload="metadata" onError={() => setFailed(f => [...f, at])}/> : embed && embedStarted ? <iframe title={`Reproduzir publicação do ${destination.network}`} src={embed} className="h-full w-full border-0" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/> : <>
          {poster && <img src={poster} alt={many ? `Mídia ${at + 1} de ${items.length}` : 'Capa da publicação'} className="absolute inset-0 h-full w-full object-contain"/>}
          {embed ? <button onClick={() => setEmbedStarted(true)} className="relative flex flex-col items-center gap-3 rounded-2xl bg-black/75 p-5 text-sm font-medium text-white"><Play size={36}/>Reproduzir vídeo</button> : (!poster || video) && <div className="relative m-4 rounded-xl bg-black/75 p-4 text-center text-sm text-white"><VideoOff className="mx-auto mb-3"/>Reprodução indisponível aqui.{destination.permalink && ' Abra a publicação na rede para assistir.'}</div>}
        </>}
        {many && <><span className="absolute right-3 top-3 z-10 rounded-full bg-black/75 px-2.5 py-1 text-xs font-medium text-white" aria-live="polite">{at + 1}/{items.length}</span>
          <button type="button" aria-label="Mídia anterior" className={`${arrow} left-2`} disabled={at === 0} onClick={() => setIndex(at - 1)}><ChevronLeft size={20}/></button>
          <button type="button" aria-label="Próxima mídia" className={`${arrow} right-2`} disabled={at === items.length - 1} onClick={() => setIndex(at + 1)}><ChevronRight size={20}/></button></>}
      </div>
      <div className="flex h-6 items-center justify-center"><span className="h-1 w-20 rounded-full bg-slate-400"/></div>
    </div>
    {many && <div className="flex flex-wrap justify-center gap-1.5">{items.map((m, i) => { const cover = m.thumbnail || (m.type === 'image' ? m.url : null); return <button key={i} type="button" aria-label={`Ver mídia ${i + 1}`} aria-current={i === at || undefined} onClick={() => setIndex(i)} className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-md border-2 bg-slate-200 text-slate-500 ${i === at ? 'border-blue-600' : 'border-transparent'}`}>{cover ? <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover"/> : <Play size={16}/>}</button>; })}</div>}
    {!direct && (!many || !poster) && <p className="text-xs leading-5 text-slate-500">{embed ? 'O player oficial depende da disponibilidade do vídeo na rede. Vídeos privados ou com restrições podem não abrir aqui.' : 'A rede pode fornecer apenas a capa, sem um vídeo reproduzível dentro do painel.'}</p>}
    {destination.permalink && <a href={destination.permalink} target="_blank" rel="noreferrer" className="flex min-h-10 items-center justify-center gap-2 rounded-lg border bg-white px-3 text-sm"><ExternalLink size={14}/>Abrir na rede</a>}
  </div>;
}
