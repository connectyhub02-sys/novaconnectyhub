'use client';
/* eslint-disable @next/next/no-img-element -- Provider thumbnails expire. */
import { useState } from 'react';
import { ExternalLink, Play, VideoOff } from 'lucide-react';
import { publicationEmbed } from '@/lib/social/publication-preview';
import type { InsightDestination } from './social-post-insights';

export function SocialPublicationPreview({ destination }: { destination: InsightDestination }) {
  const [failed, setFailed] = useState(false), [embedStarted, setEmbedStarted] = useState(false);
  const video = destination.media.find(m => m.type === 'video' && m.url);
  const image = destination.media.find(m => m.thumbnail || (m.type === 'image' && m.url));
  const poster = image?.thumbnail || image?.url || undefined;
  const embed = publicationEmbed(destination.network, destination.id);
  const direct = video && !failed;
  return <div className="space-y-3">
    <div className="mx-auto w-full max-w-72 overflow-hidden rounded-[2.5rem] border-[7px] border-slate-900 bg-slate-950 shadow-xl">
      <div className="flex h-6 items-center justify-center"><span className="h-2 w-16 rounded-full bg-slate-700"/></div>
      <div className="relative flex aspect-[9/16] items-center justify-center overflow-hidden bg-black">
        {direct ? <video key={video.url} src={video.url!} poster={poster} className="h-full w-full object-contain" controls playsInline preload="metadata" onError={() => setFailed(true)}/> : embed && embedStarted ? <iframe title={`Reproduzir publicação do ${destination.network}`} src={embed} className="h-full w-full border-0" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/> : <>
          {poster && <img src={poster} alt="Capa da publicação" className="absolute inset-0 h-full w-full object-contain"/>}
          {embed ? <button onClick={() => setEmbedStarted(true)} className="relative flex flex-col items-center gap-3 rounded-2xl bg-black/75 p-5 text-sm font-medium text-white"><Play size={36}/>Reproduzir vídeo</button> : (!poster || video) && <div className="relative m-4 rounded-xl bg-black/75 p-4 text-center text-sm text-white"><VideoOff className="mx-auto mb-3"/>Reprodução indisponível aqui.{destination.permalink && ' Abra a publicação na rede para assistir.'}</div>}
        </>}
      </div>
      <div className="flex h-6 items-center justify-center"><span className="h-1 w-20 rounded-full bg-slate-400"/></div>
    </div>
    {!direct && <p className="text-xs leading-5 text-slate-500">{embed ? 'O player oficial depende da disponibilidade do vídeo na rede. Vídeos privados ou com restrições podem não abrir aqui.' : 'A rede pode fornecer apenas a capa, sem um vídeo reproduzível dentro do painel.'}</p>}
    {destination.permalink && <a href={destination.permalink} target="_blank" rel="noreferrer" className="flex min-h-10 items-center justify-center gap-2 rounded-lg border bg-white px-3 text-sm"><ExternalLink size={14}/>Abrir na rede</a>}
  </div>;
}
