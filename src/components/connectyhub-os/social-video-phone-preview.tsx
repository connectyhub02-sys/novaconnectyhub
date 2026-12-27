'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  CheckCheck,
  ChevronUp,
  Clapperboard,
  Heart,
  Home,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  PlusSquare,
  Search,
  Send,
  Share2,
  ThumbsDown,
  ThumbsUp,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Target } from '@/lib/social/publishing-policy';
import { SocialBrandMark } from './social-brand-marks';

const defaultTabs: Target[] = ['tiktok', 'instagram', 'facebook', 'youtube'];
const orderedTargets: Target[] = [
  'threads',
  'x',
  'linkedin',
  'tiktok',
  'instagram',
  'instagram_story',
  'facebook',
  'facebook_story',
  'youtube',
  'whatsapp_status',
  'whatsapp_groups',
  'whatsapp_channel',
];

function tabLabel(target: Target, selected: Target[]): string {
  switch (target) {
    case 'threads':return 'Threads';
    case 'x':return 'X';
    case 'linkedin':return 'LinkedIn';
    case 'tiktok':
      return 'TikTok';
    case 'instagram':
      return selected.includes('instagram_story') ? 'IG Reels' : 'Instagram';
    case 'instagram_story':
      return 'IG Stories';
    case 'facebook':
      return selected.includes('facebook_story') ? 'FB Reels' : 'Facebook';
    case 'facebook_story':
      return 'FB Stories';
    case 'youtube':
      return 'YouTube';
    case 'whatsapp_status':
      return 'WA Status';
    case 'whatsapp_groups':
      return 'WA Grupos';
    case 'whatsapp_channel':
      return 'WA Canal';
  }
}

export function SocialVideoPhonePreview({
  videoUrl,
  facebookFormat='reel',
  coverTimestampMs,
  activeTarget,
  selectedTargets,
  onSelectTarget,
  accountLabel,
  title,
  captionText,
  onMetadataLoaded,
}: {
  videoUrl: string | null;
  facebookFormat?: 'reel'|'video';
  coverTimestampMs?: number | null;
  activeTarget: Target;
  selectedTargets: Target[];
  onSelectTarget: (target: Target) => void;
  accountLabel: string;
  title: string;
  captionText: string;
  onMetadataLoaded?: (info: { duration: number; width: number; height: number }) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  // Seek preview frame smoothly when the user drags the cover selector.
  useEffect(() => {
    const el = videoRef.current;
    if (!el || typeof coverTimestampMs !== 'number' || !Number.isFinite(coverTimestampMs)) return;
    if (el.readyState < 1) return;
    const sec = Math.max(0, Math.min(el.duration || 0, coverTimestampMs / 1000));
    if (Math.abs(el.currentTime - sec) > 0.12) {
      try {
        el.pause();
        el.currentTime = sec;
      } catch {
        // Some mobile browsers defer seeking until playback starts.
      }
    }
  }, [coverTimestampMs]);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el || !videoUrl) return;
    if (el.paused) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const toggleMute = () => {
    const el = videoRef.current;
    const next = !muted;
    setMuted(next);
    if (el) el.muted = next;
  };

  const tabs = selectedTargets.length > 0 ? orderedTargets.filter(t => selectedTargets.includes(t)) : defaultTabs;
  const displayTarget = tabs.includes(activeTarget) ? activeTarget : tabs[0];
  const displayHandle = accountLabel || '@suaempresa';
  const cleanCaption = captionText.trim();
  const isStory = displayTarget === 'instagram_story' || displayTarget === 'facebook_story';
  const isWhatsappStatus = displayTarget === 'whatsapp_status';
  const isWhatsappGroups = displayTarget === 'whatsapp_groups' || displayTarget === 'whatsapp_channel';
  const isFeedShort = !isStory && !isWhatsappStatus && !isWhatsappGroups;

  const displayCopy = displayTarget === 'youtube'
    ? (title.trim() ? `${title.trim()}${cleanCaption ? ` — ${cleanCaption}` : ''}` : cleanCaption || 'Título e descrição aparecem aqui.')
    : (cleanCaption || 'Sua descrição e hashtags aparecem aqui.');

  return (
    <aside aria-label="Prévia da publicação" className="flex flex-col items-center">
      {/* Network switcher pills */}
      <div className="mb-3 flex flex-wrap justify-center gap-1.5" role="tablist" aria-label="Alternar prévia por rede">
        {tabs.map(target => {
          const active = target === displayTarget;
          return (
            <button
              key={target}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectTarget(target)}
              style={active ? { backgroundColor: '#2F5BEA', color: '#FFFFFF' } : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              <SocialBrandMark brand={target} size={14} />
              <span>{target==='facebook'&&facebookFormat==='video'?'FB Vídeo':tabLabel(target, selectedTargets)}</span>
            </button>
          );
        })}
      </div>

      {/* Realistic smartphone mockup */}
      <div
        style={{ color: '#FFFFFF' }}
        className="relative w-full max-w-[272px] overflow-hidden rounded-[34px] border-[7px] border-[#0F1B33] bg-[#0B1220] shadow-xl aspect-[9/17]"
      >
        {/* Dynamic island */}
        <div className="pointer-events-none absolute left-1/2 top-2 z-30 h-4 w-20 -translate-x-1/2 rounded-full bg-black/80" aria-hidden="true" />

        {/* Video or placeholder */}
        {videoUrl ? (
          <video
            key={videoUrl}
            ref={videoRef}
            src={videoUrl}
            muted={muted}
            playsInline
            loop
            preload="metadata"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onLoadedMetadata={event => {
              const v = event.currentTarget;
              if (Number.isFinite(v.duration) && v.duration > 0) {
                onMetadataLoaded?.({ duration: v.duration, width: v.videoWidth, height: v.videoHeight });
              }
            }}
            onClick={togglePlay}
            className="absolute inset-0 h-full w-full cursor-pointer bg-black object-contain"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#172540] to-[#0B1220] px-6 text-center">
            <div style={{ color: '#DBEAFE' }} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
              <Clapperboard size={24} aria-hidden="true" />
            </div>
            <p style={{ color: '#CBD5E1' }} className="text-xs">Seu vídeo aparece aqui assim que você selecionar o arquivo.</p>
          </div>
        )}

        {/* Top gradient & network header */}
        {isWhatsappGroups ? (
          <div
            style={{ backgroundColor: 'rgba(7, 94, 84, 0.94)', color: '#FFFFFF' }}
            className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3.5 pb-2.5 pt-8 shadow-sm"
          >
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15">
                <Users size={14} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p style={{ color: '#FFFFFF' }} className="truncate text-xs font-semibold">Grupos e Canais</p>
                <p style={{ color: 'rgba(255,255,255,0.8)' }} className="truncate text-[10px]">{displayHandle}</p>
              </div>
            </div>
          </div>
        ) : (isStory || isWhatsappStatus) ? (
          <div
            style={{ color: '#FFFFFF' }}
            className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/75 via-black/30 to-transparent px-3.5 pb-6 pt-7"
          >
            {/* Story / Status progress bar */}
            <div className="mb-2.5 flex gap-1">
              <span className="h-0.5 flex-1 rounded-full bg-white" />
              <span className="h-0.5 flex-1 rounded-full bg-white/35" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <div
                  style={{
                    backgroundColor: isWhatsappStatus ? '#25D366' : displayTarget === 'facebook_story' ? '#1877F2' : '#D62976',
                    color: '#FFFFFF',
                  }}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-bold"
                >
                  {displayHandle.replace(/^@/, '').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p style={{ color: '#FFFFFF' }} className="truncate text-[11px] font-semibold leading-tight">{displayHandle}</p>
                  <p style={{ color: 'rgba(255,255,255,0.75)' }} className="text-[9px] leading-tight">
                    {isWhatsappStatus ? 'Status · Agora' : displayTarget === 'facebook_story' ? 'Facebook Stories' : 'Instagram Stories'}
                  </p>
                </div>
              </div>
              <MoreHorizontal size={15} aria-hidden="true" />
            </div>
          </div>
        ) : (
          <div
            style={{ color: '#FFFFFF' }}
            className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/65 via-black/25 to-transparent px-4 pb-6 pt-8"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold">
              {displayTarget === 'tiktok' && (
                <>
                  <span style={{ color: 'rgba(255,255,255,0.7)' }}>Seguindo</span>
                  <span style={{ color: '#FFFFFF' }} className="border-b-2 border-white pb-0.5">Para você</span>
                  <Search size={14} aria-hidden="true" />
                </>
              )}
              {displayTarget === 'instagram' && (
                <>
                  <span className="text-xs font-semibold">Reels</span>
                  <Camera size={15} aria-hidden="true" />
                </>
              )}
              {displayTarget === 'facebook' && (
                <>
                  <span className="text-xs font-semibold">{facebookFormat==='video'?'Vídeo da Página':'Reels'}</span>
                  <Search size={14} aria-hidden="true" />
                </>
              )}
              {displayTarget === 'youtube' && (
                <>
                  <span className="text-xs font-semibold">Shorts</span>
                  <Search size={14} aria-hidden="true" />
                </>
              )}
            </div>
          </div>
        )}

        {/* Interactive playback controls (play/pause + mute) */}
        {videoUrl && (
          <div className="absolute right-3 top-16 z-30 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pausar prévia' : 'Reproduzir prévia'}
              style={{ color: '#FFFFFF' }}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm transition hover:bg-black/75"
            >
              {playing ? <Pause size={14} /> : <Play size={14} className="translate-x-[1px]" />}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Ativar som da prévia' : 'Silenciar prévia'}
              style={{ color: '#FFFFFF' }}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm transition hover:bg-black/75"
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </div>
        )}

        {/* Right illustrative action rail (Reels / TikTok / Shorts only) */}
        {isFeedShort && (
          <div
            aria-hidden="true"
            style={{ color: '#FFFFFF' }}
            className="pointer-events-none absolute bottom-20 right-2.5 z-20 flex flex-col items-center gap-3.5 drop-shadow"
          >
            {displayTarget === 'tiktok' && (
              <>
                <div style={{ color: '#FFFFFF' }} className="flex h-8 w-8 items-center justify-center rounded-full border border-white bg-[#2F5BEA] text-[10px] font-semibold">
                  {displayHandle.replace(/^@/, '').slice(0, 2).toUpperCase()}
                </div>
                <div className="flex flex-col items-center gap-0.5"><Heart size={20} /><span className="text-[9px]">Curtir</span></div>
                <div className="flex flex-col items-center gap-0.5"><MessageCircle size={20} /><span className="text-[9px]">0</span></div>
                <div className="flex flex-col items-center gap-0.5"><Bookmark size={20} /><span className="text-[9px]">Salvar</span></div>
                <div className="flex flex-col items-center gap-0.5"><Share2 size={19} /><span className="text-[9px]">Enviar</span></div>
              </>
            )}
            {displayTarget === 'instagram' && (
              <>
                <Heart size={20} />
                <MessageCircle size={20} />
                <Send size={19} />
                <MoreHorizontal size={18} />
              </>
            )}
            {displayTarget === 'facebook' && (
              <>
                <div className="flex flex-col items-center gap-0.5"><ThumbsUp size={19} /><span className="text-[9px]">Curtir</span></div>
                <div className="flex flex-col items-center gap-0.5"><MessageCircle size={19} /><span className="text-[9px]">Comentar</span></div>
                <div className="flex flex-col items-center gap-0.5"><Share2 size={19} /><span className="text-[9px]">Enviar</span></div>
                <MoreHorizontal size={18} />
              </>
            )}
            {displayTarget === 'youtube' && (
              <>
                <div className="flex flex-col items-center gap-0.5"><ThumbsUp size={19} /><span className="text-[9px]">Gostei</span></div>
                <div className="flex flex-col items-center gap-0.5"><ThumbsDown size={19} /><span className="text-[9px]">Não</span></div>
                <div className="flex flex-col items-center gap-0.5"><MessageCircle size={19} /><span className="text-[9px]">0</span></div>
                <div className="flex flex-col items-center gap-0.5"><Share2 size={19} /><span className="text-[9px]">Enviar</span></div>
              </>
            )}
          </div>
        )}

        {/* Bottom area per destination */}
        {isStory ? (
          <div
            style={{ color: '#FFFFFF' }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-3.5 pb-4 pt-8"
          >
            <p style={{ color: 'rgba(255,255,255,0.78)' }} className="mb-2 text-center text-[10px]">
              Stories exibem apenas o vídeo (sem legenda escrita).
            </p>
            <div className="flex items-center gap-2">
              <div style={{ color: 'rgba(255,255,255,0.8)' }} className="flex-1 rounded-full border border-white/40 px-3 py-1.5 text-[10px]">
                Enviar mensagem…
              </div>
              <Heart size={18} aria-hidden="true" />
              <Send size={17} aria-hidden="true" />
            </div>
          </div>
        ) : isWhatsappStatus ? (
          <div
            style={{ color: '#FFFFFF' }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-4 pt-10 text-center"
          >
            {cleanCaption ? (
              <p style={{ color: '#FFFFFF' }} className="mb-2.5 line-clamp-3 break-words text-[11px] leading-snug">
                {cleanCaption}
              </p>
            ) : null}
            <div style={{ color: 'rgba(255,255,255,0.85)' }} className="flex flex-col items-center gap-0.5 text-[10px]">
              <ChevronUp size={14} aria-hidden="true" />
              <span>Responder</span>
            </div>
          </div>
        ) : isWhatsappGroups ? (
          <div
            style={{ color: '#FFFFFF' }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-3.5 pt-8"
          >
            <div
              style={{ backgroundColor: 'rgba(7, 94, 84, 0.92)', color: '#FFFFFF' }}
              className="rounded-xl px-3 py-2 text-[11px] leading-snug shadow"
            >
              <p style={{ color: '#FFFFFF' }} className="line-clamp-3 break-words">
                {cleanCaption || 'Legenda enviada junto com o vídeo nos grupos e canais.'}
              </p>
              <div style={{ color: 'rgba(255,255,255,0.78)' }} className="mt-1 flex items-center justify-end gap-1 text-[9px]">
                <span>Agora</span>
                <CheckCheck size={12} aria-hidden="true" />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div
              style={{ color: '#FFFFFF' }}
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3.5 pb-12 pt-10"
            >
              <div className="pr-11">
                <div className="flex items-center gap-1.5">
                  <span style={{ color: '#FFFFFF' }} className="truncate text-xs font-semibold">{displayHandle}</span>
                  {(displayTarget === 'instagram' || displayTarget === 'youtube') && (
                    <span style={{ color: '#FFFFFF' }} className="shrink-0 rounded-full border border-white/60 px-2 py-0.5 text-[9px] font-semibold">
                      {displayTarget === 'youtube' ? 'Inscrever-se' : 'Seguir'}
                    </span>
                  )}
                </div>
                <p style={{ color: 'rgba(255,255,255,0.95)' }} className="mt-1 line-clamp-3 break-words text-[11px] leading-snug">
                  {displayCopy}
                </p>
                <div style={{ color: 'rgba(255,255,255,0.78)' }} className="mt-1.5 flex items-center gap-1 text-[10px]">
                  <Music2 size={11} aria-hidden="true" />
                  <span className="truncate">Áudio original · {displayHandle}</span>
                </div>
              </div>
            </div>

            {/* Bottom illustrative app bar */}
            <div
              aria-hidden="true"
              style={{ color: 'rgba(255,255,255,0.85)' }}
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-white/10 bg-black/90 px-3 py-2"
            >
              <Home size={15} />
              <Search size={15} />
              <PlusSquare size={17} style={{ color: '#FFFFFF' }} />
              <MessageCircle size={15} />
              <User size={15} />
            </div>
          </>
        )}
      </div>

      <p className="mt-2.5 max-w-[272px] text-center text-[11px] leading-relaxed text-slate-500">
        Prévia ilustrativa · os botões não são gravados no vídeo e a aparência final pode variar em cada aplicativo.
      </p>
    </aside>
  );
}
