import { captionIssue, photoLimits, takesQueuedPhotos, videoBlocks, type Target, type VideoCheck } from './publishing-policy';
import { autoAdaptSpec, youtubeKind, youtubeLongWarning } from './video-capabilities';
import { isWhatsapp } from './whatsapp-extra';
import { canSplit, isMoment, momentTargets, partsNeeded, type MomentTarget } from './video-parts';

/** Places where a content stays on a profile. Stories, Status and groups disappear or go to people, so they are not "missing". */
export const republishNetworks = ['instagram', 'facebook', 'youtube', 'tiktok', 'threads', 'x', 'linkedin', 'whatsapp_channel'] as const satisfies readonly Target[];
export type RepublishNetwork = typeof republishNetworks[number];
/** Everything one content can be sent to: the networks where it stays and the places where it lasts 24 hours. */
export const republishTargets = [...republishNetworks, ...momentTargets, 'whatsapp_groups'] as const;
export type RepublishTarget = RepublishNetwork | MomentTarget | 'whatsapp_groups';
/** Places that may receive the same content again: it is gone in a day, or it goes to other people. */
export const canRepeat = (t: unknown) => isMoment(t) || t === 'whatsapp_groups';
export const isRepublishTarget = (v: unknown): v is RepublishTarget => republishTargets.includes(v as RepublishTarget);
export const networkNames: Partial<Record<Target, string>> = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', tiktok: 'TikTok', threads: 'Threads', x: 'X', linkedin: 'LinkedIn', whatsapp_channel: 'Canal do WhatsApp', instagram_story: 'Stories do Instagram', facebook_story: 'Stories do Facebook', whatsapp_status: 'Status do WhatsApp', whatsapp_groups: 'Grupos do WhatsApp' };
/** With its article: "no Instagram", "no canal do WhatsApp". */
export const placeName = (t: Target) => t === 'whatsapp_channel' ? 'canal do WhatsApp' : networkNames[t] ?? t;
/** Profiles whose posts the panel reads back. A channel receives, but its messages are not read. */
export const isReadableNetwork = (v: unknown): v is RepublishNetwork => isRepublishNetwork(v) && v !== 'whatsapp_channel';
export const isRepublishNetwork = (v: unknown): v is RepublishNetwork => republishNetworks.includes(v as RepublishNetwork);
export type RepublishMedia = { kind: 'video'; check: VideoCheck } | { kind: 'image' | 'carousel'; items: { type: 'image' | 'video' }[] };
export type RepublishAccount = { ready: boolean; label?: string | null; availability?: { enabled: boolean; reason?: string | null; paused?: boolean } };
export type RepublishOption = { target: RepublishTarget; /** Parts the whole video needs in a place of short videos. */ parts?: number; /** Said out loud before sending: the network may refuse, or only a piece goes. */ warning?: boolean; state: 'published' | 'blocked' | 'ready'; note: string; /** Which side of the network receives it, when it has two. */ place?: string; facebookFormat?: 'reel' | 'video' };
/** Networks where a photo or a carousel can go from here. */
export const acceptsPhotos = (t: unknown) => t === 'instagram' || t === 'facebook' || t === 'whatsapp_channel' || takesQueuedPhotos(t);
export const photosRefused = (t: Target) => t === 'youtube' ? 'O YouTube recebe só vídeo.' : 'O painel ainda não envia fotos para o TikTok. Lá, só vídeo.';
export const maxRepublishItems = 20;
/** What is really happening on the server, told while it happens. */
export type RepublishProgress = { step: 'library' | 'origin' | 'copies' | 'download' | 'check' | 'networks'; network?: Target; text: string; percent?: number };
export type RepublishAttempt = { network?: Target; reason: string };
export type RepublishCandidate = { network: Target; id: string; accountId: string; date: string; title: string; note: string };
/** What a network already has of a content. In doubt the network stays closed until the owner answers. */
export type RepublishDestination = { state: 'free' | 'published' | 'pending' | 'doubt'; note: string; matches?: { id: string; date: string; title: string }[]; ids?: string[] };
export type RepublishDestinations = Partial<Record<Target, RepublishDestination>>;
/** Ties the owner's look at the preview to that exact file, and to having been told about the stamp of another network. */
export const sourceStamp = (s: { kind: 'video'; mediaId: string; marked?: boolean; check: { sha256: string } } | { kind: 'image' | 'carousel'; items: { id: string }[] }) => s.kind === 'video' ? `${s.check.sha256}${s.marked ? ':marca' : ''}` : s.items.map(i => i.id).join(',');

export function republishOptions(input: {
  media: RepublishMedia; published: readonly Target[]; pending?: readonly Target[]; networks: readonly RepublishTarget[];
  accounts?: Partial<Record<Target, RepublishAccount>>; facebookVideo: boolean; tiktokMaxSeconds?: number;
}): RepublishOption[] {
  return input.networks.map(target => {
    const blocked = (note: string): RepublishOption => ({ target, state: 'blocked', note });
    if (input.published.includes(target)) return { target, state: 'published', note: 'Já publicado nesta rede.' };
    if (input.pending?.includes(target)) return blocked('Já há um rascunho ou envio deste conteúdo para esta rede.');
    const account = input.accounts?.[target];
    if (account && account.availability?.enabled === false) return blocked(account.availability.reason || 'Rede indisponível nesta conta.');
    if (account && !account.ready) return blocked('Conecte e escolha a conta em Contas conectadas.');
    const { media } = input;
    if (isMoment(target)) {
      if (media.kind !== 'video') return media.items[0]?.type === 'image' ? { target, state: 'ready', note: media.kind === 'carousel' ? target === 'whatsapp_status' && media.items.every(i => i.type === 'image') ? `As ${media.items.length} fotos, uma por Status.` : 'Entra a primeira foto do carrossel.' : target === 'whatsapp_status' ? 'Foto com a legenda.' : 'Foto em pé, sem corte.' } : blocked('A primeira mídia do carrossel é um vídeo. Aqui entra só foto.');
      const blocks = videoBlocks(media.check, target, 'reel', true); if (blocks.length) return blocked(blocks.join(' '));
      const parts = partsNeeded(media.check, target);
      if (parts > 1 && !canSplit(media.check, target)) return { target, state: 'ready', warning: true, note: 'Passa de 3 minutos, então não é dividido. Se marcar, entram só os primeiros 30 segundos.' };
      return { target, state: 'ready', note: parts > 1 ? `Em ${parts} partes de até 30 segundos, na ordem.` : 'O vídeo entra inteiro.', ...(parts > 1 ? { parts } : {}) };
    }
    if (media.kind !== 'video' && isWhatsapp(target)) {
      if (media.items.length > 10 || (media.items.length > 1 && media.items.some(i => i.type === 'video'))) return blocked('No WhatsApp entra um vídeo ou até 10 fotos, sem misturar.');
      return { target, state: 'ready', note: media.items.length > 1 ? `As ${media.items.length} fotos, na mesma ordem.` : 'Foto com o texto.' };
    }
    if (media.kind !== 'video') {
      if (takesQueuedPhotos(target)) {
        if (media.items.some(m => m.type === 'video')) return blocked('Este carrossel tem vídeo. Aqui entram só fotos.');
        const limit = photoLimits[target], count = media.items.length;
        if (count > limit) return { target, state: 'ready', warning: true, note: `Cabem até ${limit} fotos por publicação. Entram as ${limit} primeiras das ${count}.` };
        return { target, state: 'ready', note: count > 1 ? `As ${count} fotos, na mesma ordem.` : 'Foto com o texto.' };
      }
      if (target !== 'instagram' && target !== 'facebook') return blocked(photosRefused(target));
      if (media.kind === 'carousel' && media.items.length > 10) return blocked('O carrossel aceita até 10 mídias.');
      if (target === 'facebook' && media.items.some(m => m.type === 'video')) return blocked('O álbum do Facebook aceita só fotos, e este carrossel tem vídeo.');
      return { target, state: 'ready', note: media.kind === 'carousel' ? `Carrossel com ${media.items.length} mídias, na mesma ordem.` : 'Foto no feed.' };
    }
    const { check } = media;
    if (target === 'facebook') {
      const reel = videoBlocks(check, target, 'reel', false);
      if (!reel.length) return { target, state: 'ready', note: 'Entra como Reel.', facebookFormat: 'reel' };
      // The whole video first; the 90 second cut only when there is no other way in.
      if (input.facebookVideo && !videoBlocks(check, target, 'video', false).length) return { target, state: 'ready', note: 'Entra como vídeo completo da Página.', facebookFormat: 'video' };
      const blocks = videoBlocks(check, target, 'reel', true);
      if (blocks.length) return blocked(blocks.join(' '));
      return { target, state: 'ready', note: `Entra como Reel, com ${autoAdaptSpec(check, target, 'reel')?.summary}.`, warning: true, facebookFormat: 'reel' };
    }
    const blocks = videoBlocks(check, target, 'reel', true);
    if (target === 'tiktok' && input.tiktokMaxSeconds && check.duration > input.tiktokMaxSeconds) blocks.push(`Esta conta TikTok aceita até ${input.tiktokMaxSeconds} segundos.`);
    if (blocks.length) return blocked(blocks.join(' '));
    const spec = autoAdaptSpec(check, target);
    const place = target === 'youtube' ? { place: youtubeKind(check) === 'short' ? 'YouTube Shorts' : 'YouTube Vídeos' } : {};
    if (spec) return { target, state: 'ready', note: `Com ${spec.summary}.`, ...place };
    if (target === 'youtube' && check.duration > 900) return { target, state: 'ready', note: youtubeLongWarning, warning: true, ...place };
    if (target === 'youtube') return { target, state: 'ready', note: youtubeKind(check) === 'short' ? 'Entra como Short.' : 'Entra como vídeo comum, não como Short.', ...place };
    return { target, state: 'ready', note: 'O vídeo entra inteiro.' };
  });
}

/** The caption as each network accepts it. Cuts at a word, and only when the text is over the limit. */
export function adaptCaption(target: Target, text: string): string {
  let result = target === 'youtube' ? text.replace(/[<>]/g, '') : text;
  if (!captionIssue(target, result)) return result;
  let low = 0, high = result.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (captionIssue(target, `${result.slice(0, middle)}…`)) high = middle - 1; else low = middle;
  }
  const cut = result.slice(0, low), word = cut.search(/\s\S*$/);
  result = (word > low * 0.6 ? cut.slice(0, word) : cut).trimEnd().replace(/[\uD800-\uDBFF]$/, '');
  return `${result}…`;
}
export function republishTitle(title: string, caption: string): string {
  const source = (title.trim() || caption.split('\n').find(l => l.trim()) || 'Vídeo').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  return (source.length > 100 ? `${source.slice(0, 99).replace(/\s\S*$/, '').replace(/[\uD800-\uDBFF]$/, '')}…` : source) || 'Vídeo';
}
/** One time per content, in the order they were chosen. */
export function republishTimes(start: number, count: number, everyMinutes: number): number[] {
  return Array.from({ length: count }, (_, i) => start + i * everyMinutes * 60000);
}
export function scheduleIssue(times: number[], now: number): string | null {
  if (times.some(t => !Number.isFinite(t))) return 'Escolha o dia e a hora da primeira publicação.';
  if (times[0] < now + 120000) return 'O primeiro horário já passou ou está muito próximo.';
  if (times[times.length - 1] > now + 28 * 86400000) return 'O último horário passa de 28 dias. Diminua o intervalo ou a quantidade.';
  return null;
}
