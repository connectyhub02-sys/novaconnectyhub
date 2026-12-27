import type { CreatorInfo, Target, VideoCheck } from './publishing-policy';

/** API rules, not native-app limits. Updating these rules requires boundary tests. */
export const videoPolicy = {
  version: '2026-12-27',
  threads: {source:'https://developers.facebook.com/documentation/threads/posts',maxSeconds:300},
  x: {source:'https://docs.x.com/x-api/media/quickstart/best-practices',maxSeconds:1200},
  linkedin: {source:'https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/videos-api',maxSeconds:1800},
  facebook: { source: 'https://developers.facebook.com/documentation/video-api/guides/reels-publishing', maxSeconds: 90 },
  facebook_story: { source: 'https://developers.facebook.com/documentation/video-api/guides/stories-publishing', maxSeconds: 60 },
  instagram: { source: 'https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media', maxSeconds: 900 },
  instagram_story: { source: 'https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media', maxSeconds: 60 },
  whatsapp_status: { maxSeconds: 90, maxBytes: 64 * 1024 * 1024 },
  whatsapp_groups: { maxSeconds: null, maxBytes: 64 * 1024 * 1024 },
  whatsapp_channel: { maxSeconds: null, maxBytes: 64 * 1024 * 1024 },
  tiktok: { source: 'https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide', maxSeconds: null },
  youtube: { source: 'https://support.google.com/youtube/answer/15424877', maxSeconds: null },
} as const;

export type VideoAdaptSpec = {
  needsTrim: boolean;
  maxSeconds: number | null;
  needsCompress: boolean;
  maxBytes: number | null;
  summary: string;
};

/** One cut for the three places that last 24 hours: the same files serve all of them. Each one alone accepts more. */
export const momentLimits = { maxSeconds: 30, maxBytes: 64 * 1024 * 1024 } as const;
/** Longer videos are not cut in parts for these places. */
export const maxSplitSeconds = 180;
/** YouTube takes longer videos only from verified channels, and does not tell which ones are. */
export const youtubeLongWarning = 'Passa de 15 minutos: o YouTube só aceita se o canal já foi verificado por telefone.';

export function targetAutoAdaptLimits(target: Target, facebookFormat: 'reel' | 'video' = 'reel'): { maxSeconds: number | null; maxBytes: number | null } | null {
  if (target === 'whatsapp_status' || target === 'facebook_story' || target === 'instagram_story') return momentLimits;
  if (target === 'whatsapp_groups' || target === 'whatsapp_channel') return { maxSeconds: null, maxBytes: 64 * 1024 * 1024 };
  if (target === 'facebook' && facebookFormat === 'reel') return { maxSeconds: 90, maxBytes: null };
  return null;
}

export function autoAdaptSpec(
  check: Pick<VideoCheck, 'duration' | 'sizeBytes'> | null | undefined,
  target: Target,
  facebookFormat: 'reel' | 'video' = 'reel',
): VideoAdaptSpec | null {
  if (!check || !Number.isFinite(check.duration) || check.duration <= 0) return null;
  const limits = targetAutoAdaptLimits(target, facebookFormat);
  if (!limits) return null;
  const needsTrim = limits.maxSeconds !== null && check.duration > limits.maxSeconds + 0.25;
  const needsCompress = limits.maxBytes !== null && (check.sizeBytes ?? 0) > limits.maxBytes;
  if (!needsTrim && !needsCompress) return null;
  const parts: string[] = [];
  if (needsTrim && limits.maxSeconds) parts.push(`corte automático em ${limits.maxSeconds}s`);
  if (needsCompress && limits.maxBytes) parts.push(`otimização para até ${Math.round(limits.maxBytes / 1024 / 1024)} MB`);
  return {
    needsTrim,
    maxSeconds: limits.maxSeconds,
    needsCompress,
    maxBytes: limits.maxBytes,
    summary: parts.join(' e '),
  };
}

export function videoOrientation(check: Pick<VideoCheck, 'width' | 'height'>) {
  return check.width === check.height ? 'Quadrado' : check.width > check.height ? 'Horizontal' : 'Vertical';
}

/** Shorts are square or vertical and last up to three minutes; YouTube has the final word. */
export const youtubeKind = (check: Pick<VideoCheck, 'width' | 'height' | 'duration'>): 'short' | 'video' => check.duration <= 180 && check.width <= check.height ? 'short' : 'video';

export function videoDescription(check: Pick<VideoCheck, 'width' | 'height' | 'duration'>) {
  const seconds = Math.round(check.duration);
  return `${videoOrientation(check)} · ${check.width} × ${check.height} · ${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

export function videoCompatibility(
  check: VideoCheck,
  target: Target,
  creator?: CreatorInfo | null,
  facebookFormat: 'reel' | 'video' = 'reel',
  options?: { allowAutoAdapt?: boolean },
) {
  const blocks: string[] = [], recommendations: string[] = [];
  const allowAutoAdapt = Boolean(options?.allowAutoAdapt);
  const { width, height, fps, duration } = check;
  if (![1, 2].includes(check.version) || check.videoCodec !== 'h264' || (check.audioCodec && check.audioCodec !== 'aac')) blocks.push('Neste conector, use MP4 com vídeo H.264 e áudio AAC.');
  if (![width, height, fps, duration].every(v => Number.isFinite(v) && v > 0)) blocks.push('Verifique novamente as características do arquivo.');
  if (target === 'threads' && (duration > 300 || (check.sizeBytes ?? 0) > 1024**3)) blocks.push('Threads: use vídeo de até 5 minutos e 1 GB.');
  // X now allows 20-minute default Post video; our existing media pipeline caps files at 2 GB.
  if (target === 'x' && (duration > 1200 || (check.sizeBytes ?? 0) > 2*1024**3)) blocks.push('X: este conector aceita até 20 minutos e 2 GB.');
  if (target === 'linkedin' && (duration > 1800 || (check.sizeBytes ?? 0) > 500*1024**2)) blocks.push('LinkedIn: use vídeo de até 30 minutos e 500 MB.');
  if(target==='threads'&&(width>1920||width/height<0.01||width/height>10||fps<23||fps>60))blocks.push('Threads: largura máxima 1920, proporção entre 0,01:1 e 10:1 e 23 a 60 quadros/s.');
  if(target==='x'&&(fps>60||width/height<1/3||width/height>3))blocks.push('X: use até 60 quadros/s e proporção entre 1:3 e 3:1.');
  if(target==='linkedin'&&check.sizeBytes!==undefined&&check.sizeBytes<75*1024)blocks.push('LinkedIn: o arquivo precisa ter pelo menos 75 KB.');
  if (duration < (target === 'youtube'||target==='threads' ? 0.1 : target==='x'?0.5:3)) blocks.push('O vídeo é mais curto que o mínimo aceito neste destino.');
  if (target === 'facebook' && facebookFormat === 'video') {
    // Conservative application limits, not a statement of Meta native limits.
    if (duration > 1200 || (check.sizeBytes ?? 0) > 250 * 1024 * 1024) blocks.push('O vídeo completo do Facebook nesta integração aceita até 20 minutos e 250 MB.');
    recommendations.push('Vídeo completo da Página, sem corte automático. As permissões e a disponibilidade da conta são conferidas antes do envio.');
  }
  if (target === 'facebook' && facebookFormat === 'reel') {
    if (duration > 90) {
      if (allowAutoAdapt) recommendations.push('Facebook Reels: corte automático de 90 segundos será gerado no envio.');
      else blocks.push('Facebook Reels aceita vídeos de até 90 segundos. Escolha Vídeo completo da Página para preservar a duração ou use um corte mais curto.');
    }
    if ((check.sizeBytes ?? 0) > 2 * 1024 ** 3) blocks.push('Facebook Reels aceita arquivos de até 2 GB.');
    if (Math.abs(width / height - 9 / 16) > 0.002 || width < 540 || height < 960) blocks.push('Facebook Reels exige proporção 9:16 e resolução mínima de 540 × 960.');
    if (fps < 24 || fps > 60) blocks.push('Facebook Reels aceita de 24 a 60 quadros/s.');
  }
  const moment = target === 'facebook_story' ? 'Facebook Stories' : target === 'instagram_story' ? 'Instagram Stories' : target === 'whatsapp_status' ? 'WhatsApp Status' : null;
  if (moment && duration > momentLimits.maxSeconds + 0.25) {
    if (allowAutoAdapt) recommendations.push(`${moment}: corte automático de 30 segundos será gerado no envio.`);
    else blocks.push(`${moment}: use um arquivo de até 30 segundos ou desmarque este lugar.`);
  }
  if (target === 'facebook_story') {
    if (Math.abs(width / height - 9 / 16) > 0.002 || width < 540 || height < 960) blocks.push('Facebook Stories exige proporção 9:16 e resolução mínima de 540 × 960.');
    if (fps < 24 || fps > 60) blocks.push('Facebook Stories aceita de 24 a 60 quadros/s.');
  }
  if (target === 'instagram') {
    if (duration > 900) blocks.push('Instagram Reels aceita vídeos de até 15 minutos.');
    if (width > 1920 || width / height < 0.01 || width / height > 10) blocks.push('Instagram Reels: largura máxima de 1920 pixels e proporção entre 0,01:1 e 10:1.');
    if (fps < 23 || fps > 60) blocks.push('Instagram Reels aceita de 23 a 60 quadros/s.');
    if ((check.sizeBytes ?? 0) > 300 * 1024 * 1024) blocks.push('Instagram Reels aceita arquivos de até 300 MB.');
    if ((check.videoBitrate ?? 0) > 25_000_000) blocks.push('Instagram Reels aceita bitrate de vídeo de até 25 Mbps.');
    if (Math.abs(width / height - 9 / 16) > 0.002) recommendations.push('9:16 é recomendado para ocupar a tela; o formato atual não será recortado automaticamente.');
  }
  if (target === 'instagram_story') {
    if (width > 1920 || width / height < 0.01 || width / height > 10) blocks.push('Instagram Stories: largura máxima de 1920 pixels.');
    if (fps < 23 || fps > 60) blocks.push('Instagram Stories aceita de 23 a 60 quadros/s.');
    if ((check.sizeBytes ?? 0) > 100 * 1024 * 1024) {
      if (allowAutoAdapt) recommendations.push('Instagram Stories: o vídeo será otimizado automaticamente para até 64 MB no envio.');
      else blocks.push('Instagram Stories aceita arquivos de até 100 MB.');
    }
    if ((check.videoBitrate ?? 0) > 25_000_000) blocks.push('Instagram Stories aceita bitrate de vídeo de até 25 Mbps.');
  }
  if (target === 'whatsapp_status') {
    if ((check.sizeBytes ?? 0) > 64 * 1024 * 1024) {
      if (allowAutoAdapt) recommendations.push('WhatsApp Status: o vídeo será otimizado automaticamente para até 64 MB no envio.');
      else blocks.push('WhatsApp Status aceita vídeos de até 64 MB.');
    }
  }
  if (target === 'whatsapp_groups' || target === 'whatsapp_channel') {
    const place = target === 'whatsapp_groups' ? 'WhatsApp Grupos' : 'Canal do WhatsApp';
    if ((check.sizeBytes ?? 0) > 64 * 1024 * 1024) {
      if (allowAutoAdapt) recommendations.push(`${place}: o vídeo será otimizado automaticamente para até 64 MB no envio.`);
      else blocks.push(`${place} aceita vídeos de até 64 MB.`);
    }
  }
  if (target === 'tiktok') {
    if (Math.min(width, height) < 360 || Math.max(width, height) > 4096 || fps < 23 || fps > 60) blocks.push('TikTok: dimensões entre 360 e 4096 e taxa entre 23 e 60 quadros/s.');
    if ((check.sizeBytes ?? 0) > 4 * 1024 ** 3) blocks.push('TikTok aceita arquivos de até 4 GB.');
    if (creator && duration > creator.max_video_post_duration_sec) blocks.push(`Esta conta TikTok aceita até ${creator.max_video_post_duration_sec} segundos.`);
    if (!creator) recommendations.push('A duração e as opções finais dependem da conta TikTok selecionada.');
  }
  if (target === 'youtube' && duration > 900) recommendations.push(youtubeLongWarning);
  if (target === 'youtube') recommendations.push(youtubeKind(check) === 'short' ? 'Provável Short. A classificação final é do YouTube.' : 'Vídeo convencional do YouTube.');
  return { blocks, recommendations, policyVersion: videoPolicy.version };
}
