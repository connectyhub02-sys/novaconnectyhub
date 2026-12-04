import { validSocialId } from './insights-model';
import type { Target } from './publishing-policy';

/** Embed URLs are constructed from validated IDs, never arbitrary provider HTML. */
export function publicationEmbed(network: Target, id: string | null) {
  if (!id || !validSocialId(network, id)) return null;
  if (network === 'youtube') return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
  if (network === 'tiktok') return `https://www.tiktok.com/player/v1/${id}?autoplay=0&rel=0`;
  return null;
}
