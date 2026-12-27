import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseContentOrigin, type ContentReference } from './content-groups-model';
import type { Target } from './publishing-policy';
import { canRepeat } from './republish-plan';

export type ContentState = { refs: ContentReference[]; targets: { target: Target; state: string }[]; posts: string[] };
export const duplicateMessage = 'Este conteúdo já está publicado ou a caminho desta rede. Nada foi enviado de novo.';
export const isDuplicateError = (error: { message?: string } | null | undefined) => Boolean(error?.message?.includes('duplicate_content_target'));
export const busyStates = ['published', 'queued', 'scheduled', 'processing', 'uncertain'];
/** Every confirmed link of a content and what each network has of it, answered by the database (0362). */
export async function contentState(client: SupabaseClient, org: string, origin: unknown, except: string | null = null): Promise<ContentState> {
  const r = await client.rpc('social_content_state', { p_org: org, p_origin: parseContentOrigin(origin), p_except: except });
  if (r.error || !Array.isArray(r.data?.targets) || !Array.isArray(r.data?.refs)) throw Error('Não foi possível conferir onde este conteúdo já está. Nada foi enviado.');
  return r.data as ContentState;
}
/** The last look before a network receives anything. */
export async function assertContentFree(client: SupabaseClient, org: string, origin: unknown, target: Target, post: string) {
  if ((await contentState(client, org, origin, post)).targets.some(t => t.target === target && busyStates.includes(t.state) && !(canRepeat(target) && ['published', 'uncertain'].includes(t.state)))) throw Error(duplicateMessage);
}
