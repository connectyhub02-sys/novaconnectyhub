import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteR2Object, listR2Objects, loadR2Config } from "@/lib/storage/r2";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type ErasedOwners = { companies: string[]; leads: string[]; user?: string | null };

/** A file belongs to whoever has its id as one of the folders: generated-media/…/<company>/…, leads/<lead>/…, profiles/avatars/<user>/… */
export function ownedKey(key: string, owners: Set<string>) {
  return key.split("/").slice(0, -1).some((folder) => owners.has(folder.toLowerCase()));
}

/** Removes every file of companies, leads and people that no longer exist. Whoever is still in the database keeps theirs. */
export async function removeErasedFiles(client: SupabaseClient, erased: ErasedOwners) {
  const total = { removed: 0, failed: 0 };
  const companies = await missing(client, "organizations", erased.companies);
  const owners = new Set([...companies, ...await missing(client, "leads", erased.leads), ...await missing(client, "profiles", erased.user ? [erased.user] : [])]);
  if (!owners.size) return total;

  const r2 = await loadR2Config(client);
  if (!r2.ok) throw new Error(r2.error);
  for (let after = "";;) {
    const page = await listR2Objects(r2.config, after), keys = page.filter((key) => ownedKey(key, owners));
    for (let at = 0; at < keys.length; at += 10) {
      const results = await Promise.all(keys.slice(at, at + 10).map((key) => deleteR2Object(r2.config, key).catch(() => ({ ok: false as const }))));
      for (const result of results) if (result.ok) total.removed += 1; else total.failed += 1;
    }
    if (page.length < 1000) break;
    after = page[page.length - 1];
  }
  for (const id of companies) await removeBucketFolder(client, "lead-archive", id, total);
  return total;
}

async function missing(client: SupabaseClient, table: "organizations" | "leads" | "profiles", list: string[]) {
  const ids = [...new Set(list.filter((id) => uuid.test(id)).map((id) => id.toLowerCase()))], gone: string[] = [];
  for (let at = 0; at < ids.length; at += 100) {
    const batch = ids.slice(at, at + 100), { data, error } = await client.from(table).select("id").in("id", batch);
    if (error) throw new Error(error.message);
    const alive = new Set((data ?? []).map((row) => String(row.id)));
    gone.push(...batch.filter((id) => !alive.has(id)));
  }
  return gone;
}

async function removeBucketFolder(client: SupabaseClient, bucket: string, folder: string, total: { removed: number; failed: number }) {
  const files: string[] = [], folders = [folder];
  while (folders.length) {
    const path = folders.pop()!;
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await client.storage.from(bucket).list(path, { limit: 1000, offset });
      if (error) { total.failed += 1; break; }
      for (const entry of data ?? []) (entry.id ? files : folders).push(`${path}/${entry.name}`);
      if ((data ?? []).length < 1000) break;
    }
  }
  for (let at = 0; at < files.length; at += 100) {
    const batch = files.slice(at, at + 100), { error } = await client.storage.from(bucket).remove(batch);
    if (error) total.failed += batch.length; else total.removed += batch.length;
  }
}

/** Runs after the answer: a customer can have thousands of files. The result stays in the audit log. */
export async function removeErasedFilesAndRecord(client: SupabaseClient, actorId: string, erased: ErasedOwners) {
  const result = await removeErasedFiles(client, erased).catch((error: unknown) => ({ removed: 0, failed: -1, error: error instanceof Error ? error.message : "erro" }));
  if (result.failed) console.error("[admin] Arquivos de empresa excluída que não saíram", result);
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: "admin.company.files_purged", target_table: "organizations", target_id: erased.companies[0] ?? null, metadata: { companies: erased.companies, ...result } });
  return result;
}
