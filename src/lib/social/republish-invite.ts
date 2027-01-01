import { networkNames } from './republish-plan';
import type { Target } from './publishing-policy';
import { extraLimits, type WhatsappExtra } from './whatsapp-extra';

/** In a group or channel the post may go without the video: the cover or just the text, with a button that opens it on the network. */
export type InviteShow = 'cover' | 'text';
export type Invite = { show: InviteShow; coverId?: string };
/** Where the content is already live, with its address there. */
export type ContentLink = { network: Target; url: string };
export const canInvite = (t: unknown) => t === 'whatsapp_groups' || t === 'whatsapp_channel';

/** One address per network, in the order that brings more followers. */
export function contentLinks(found: { network: Target; url: string | null | undefined }[]): ContentLink[] {
  const order: Target[] = ['instagram', 'youtube', 'tiktok', 'facebook', 'threads', 'linkedin'], list: ContentLink[] = [];
  for (const network of order) { const url = found.find(f => f.network === network && /^https:\/\/\S+$/.test(f.url ?? ''))?.url; if (url) list.push({ network, url }); }
  return list;
}
export const inviteLabel = (network: Target) => `Ver no ${networkNames[network]}`;
export function inviteExtra(links: ContentLink[], labels: Partial<Record<Target, string>> = {}): WhatsappExtra {
  return { kind: 'buttons', buttons: links.slice(0, extraLimits.buttons).map(l => ({ type: 'link', label: labels[l.network] ?? inviteLabel(l.network), value: l.url })) };
}
export function parseInvite(raw: unknown): Invite | null {
  if (raw === undefined || raw === null) return null;
  const v = raw as Invite;
  if (v.show !== 'cover' && v.show !== 'text') throw Error('Escolha mandar a capa ou só o texto.');
  if (v.coverId !== undefined && (typeof v.coverId !== 'string' || !/^[a-f0-9-]{36}$/i.test(v.coverId))) throw Error('Capa inválida.');
  return { show: v.show, ...(v.show === 'cover' && v.coverId ? { coverId: v.coverId } : {}) };
}
