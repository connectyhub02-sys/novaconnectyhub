import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

export type ListChoices = { hidden: string[]; different: string[] };
const validKey = (key: unknown): key is string => typeof key === 'string' && key.length >= 3 && key.length <= 1200 && !/[\0\n]/.test(key);

/** Never stops the list: without the answer, everything simply stays in sight. */
export async function readListChoices(client: SupabaseClient, org: string): Promise<ListChoices> {
  const r = await client.from('social_list_choices').select('kind,item_key').eq('organization_id', org).order('created_at', { ascending: false }).limit(5000);
  const rows = r.error ? [] : r.data as { kind: string; item_key: string }[];
  return { hidden: rows.filter(c => c.kind === 'hidden').map(c => c.item_key), different: rows.filter(c => c.kind === 'different').map(c => c.item_key) };
}
/** hide and show only touch the list of the panel; the posts stay as they are on the networks. */
export async function changeListChoices(client: SupabaseClient, org: string, user: string, action: 'hide' | 'show' | 'different', keys: unknown) {
  if (!Array.isArray(keys) || !keys.length || keys.length > 60 || !keys.every(validKey)) throw Error('Publicação inválida. Atualize a lista.');
  const r = action === 'show'
    ? await client.from('social_list_choices').delete().eq('organization_id', org).eq('kind', 'hidden').in('item_key', keys)
    : await client.from('social_list_choices').upsert(keys.map(item_key => ({ organization_id: org, kind: action === 'hide' ? 'hidden' : 'different', item_key, created_by: user })), { onConflict: 'organization_id,kind,item_key', ignoreDuplicates: true });
  if (r.error) throw Error('Não foi possível guardar sua escolha. Tente de novo.');
}
