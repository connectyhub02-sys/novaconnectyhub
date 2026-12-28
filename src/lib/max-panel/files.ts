import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Same block size of the phone upload, so that one sender in the computer serves both. */
export const maxFilePartBytes = 8 * 1024 * 1024;
const largest = 100 * 1024 * 1024, bucket = "max-files", table = "max_files";
const types: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
  mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4",
  pdf: "application/pdf", txt: "text/plain", md: "text/markdown", csv: "text/csv", json: "application/json",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", zip: "application/zip", epub: "application/epub+zip",
};
type Row = { id: string; name: string; type: string; size: number; hashes: string[] | null; parts: number; state: string };
const columns = "id,name,type,size,hashes,parts,state";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const sha = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const blocks = (size: number) => Math.ceil(size / maxFilePartBytes);
const late = "Este envio venceu. Peça outro.";

export function maxFileType(name: unknown) {
  const clean = typeof name === "string" ? name.replace(/[\u0000-\u001f\\/:*?"<>|]+/g, " ").trim().slice(-180) : "";
  const type = types[clean.split(".").pop()?.toLowerCase() ?? ""];
  if (clean.length < 3 || !type) throw Error("Esse tipo de arquivo não entra no painel. Uso foto, vídeo, áudio, PDF, texto, planilha, documento ou zip.");
  return { name: clean, type };
}
export async function createMaxFile(client: SupabaseClient, input: Record<string, unknown>, actor: string, device: string) {
  const { name, type } = maxFileType(input.name), size = input.size;
  if (!Number.isSafeInteger(size) || (size as number) < 1 || (size as number) > largest) throw Error("O arquivo precisa ter até 100 MB.");
  await clearMaxFiles(client);
  const token = randomBytes(24).toString("base64url");
  const saved = await client.from(table).insert({ device, actor, name, type, size, token_hash: sha(token) }).select("id").single();
  if (saved.error) throw Error("Não consegui abrir o envio.");
  return { id: saved.data.id as string, token };
}
async function opened(client: SupabaseClient, token: unknown): Promise<Row> {
  if (typeof token !== "string" || !/^[\w-]{32}$/.test(token)) throw Error(late);
  const r = await client.from(table).select(columns).eq("token_hash", sha(token)).neq("state", "removed").gt("expires_at", new Date().toISOString()).maybeSingle();
  if (r.error || !r.data) throw Error(late);
  return r.data as Row;
}
const view = (r: Row) => ({ id: r.id, received: Math.min(r.parts * maxFilePartBytes, Number(r.size)) });

export async function openMaxFile(client: SupabaseClient, token: unknown) { return { title: (await opened(client, token)).name }; }
export async function startMaxFile(client: SupabaseClient, token: unknown, body: Record<string, unknown>) {
  const row = await opened(client, token), hashes = body.hashes;
  if (body.size !== Number(row.size) || !Array.isArray(hashes) || hashes.length !== blocks(Number(row.size)) || hashes.some(h => typeof h !== "string" || !/^[a-f0-9]{64}$/.test(h))) throw Error("O arquivo mudou depois do pedido. Envie de novo.");
  if (row.hashes) {
    if (JSON.stringify(row.hashes) !== JSON.stringify(hashes)) throw Error("Este envio já recebeu outro arquivo.");
    return view(row);
  }
  const r = await client.from(table).update({ hashes, state: "sending" }).eq("id", row.id).is("hashes", null).select(columns).maybeSingle();
  if (r.error || !r.data) throw Error("Não consegui iniciar o envio.");
  return view(r.data as Row);
}
export async function writeMaxFilePart(client: SupabaseClient, token: unknown, id: unknown, part: number, bytes: Buffer) {
  const row = await opened(client, token), total = Number(row.size);
  if (row.id !== id || !row.hashes) throw Error("Este envio não pertence a este código.");
  if (!Number.isInteger(part) || part < 1 || part > row.hashes.length) throw Error("Bloco inválido.");
  if (bytes.length !== Math.min(maxFilePartBytes, total - (part - 1) * maxFilePartBytes) || sha(bytes) !== row.hashes[part - 1]) throw Error("O bloco chegou diferente do arquivo.");
  // Already received: the answer of the first time was lost on the way.
  if (part <= row.parts) return view(row);
  if (part !== row.parts + 1) throw Error("Falta um bloco anterior.");
  const saved = await client.storage.from(bucket).upload(`${row.id}/${part}`, bytes, { contentType: "application/octet-stream", upsert: true });
  if (saved.error) throw Error("Não consegui guardar o arquivo. Tente de novo.");
  const r = await client.from(table).update({ parts: part }).eq("id", row.id).eq("parts", part - 1).select(columns).maybeSingle();
  return view(r.data ? r.data as Row : { ...row, parts: part });
}
export async function completeMaxFile(client: SupabaseClient, token: unknown, id: unknown) {
  const row = await opened(client, token);
  if (row.id !== id || !row.hashes || row.parts !== row.hashes.length) throw Error("Ainda faltam partes do arquivo.");
  const r = await client.from(table).update({ state: "ready" }).eq("id", row.id);
  if (r.error) throw Error("Não consegui concluir o envio.");
  return view(row);
}

/** Files of one field or several, exactly as Max named them in the request. */
export type FileFields = Record<string, string[]>;
export function readFileFields(raw: unknown, allowed: string[]): FileFields | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "object" || Array.isArray(raw)) throw Error(`Mande files com o nome do campo: ${allowed.join(", ")}.`);
  const out = Object.fromEntries(Object.entries(raw).map(([field, ids]) => [field, (Array.isArray(ids) ? ids : [ids]).map(String)]));
  const all = Object.values(out).flat();
  if (!all.length) return undefined;
  if (!allowed.length) throw Error("Esta ação não recebe arquivo.");
  if (Object.keys(out).some(f => !allowed.includes(f))) throw Error(`Aqui o arquivo vai em ${allowed.join(" ou ")}.`);
  if (all.length > 12 || all.some(id => !uuid.test(id))) throw Error("Envie até 12 arquivos, pelos ids que o envio devolveu.");
  return out;
}
async function owned(client: SupabaseClient, ids: string[], device: string) {
  const r = await client.from(table).select(columns).eq("device", device).eq("state", "ready").gt("expires_at", new Date().toISOString()).in("id", ids);
  if (r.error) throw Error("Não consegui abrir os arquivos enviados.");
  const found = new Map((r.data as Row[]).map(f => [f.id, f]));
  if (ids.some(id => !found.has(id))) throw Error("Um dos arquivos não terminou de chegar ou já venceu. Envie de novo.");
  return found;
}
/** Says the names before asking the owner, and refuses early what is not there. */
export async function describeFiles(client: SupabaseClient, fields: FileFields, device: string) {
  const found = await owned(client, [...new Set(Object.values(fields).flat())], device);
  return Object.fromEntries(Object.entries(fields).map(([field, ids]) => [field, ids.map(id => found.get(id)!.name)]));
}
export async function loadFiles(client: SupabaseClient, fields: FileFields, device: string) {
  const found = await owned(client, [...new Set(Object.values(fields).flat())], device), files: { field: string; file: File }[] = [];
  for (const [field, ids] of Object.entries(fields)) for (const id of ids) {
    const row = found.get(id)!, parts: ArrayBuffer[] = [];
    for (let i = 1; i <= row.parts; i++) {
      const r = await client.storage.from(bucket).download(`${id}/${i}`);
      const bytes = r.data ? await r.data.arrayBuffer() : null;
      if (!bytes || sha(Buffer.from(bytes)) !== row.hashes?.[i - 1]) throw Error("O arquivo guardado não confere. Envie de novo.");
      parts.push(bytes);
    }
    files.push({ field, file: new File(parts, row.name, { type: row.type }) });
  }
  return files;
}
/** What waited here leaves after a day: contact lists and drafts do not stay behind. */
export async function clearMaxFiles(client: SupabaseClient) {
  const old = await client.from(table).select("id,parts").lte("expires_at", new Date().toISOString()).neq("state", "removed").limit(20);
  for (const f of (old.error ? [] : old.data ?? []) as { id: string; parts: number }[]) {
    // One more than recorded: the last block may have arrived without being written down.
    const gone = await client.storage.from(bucket).remove(Array.from({ length: Math.min(13, f.parts + 1) }, (_, i) => `${f.id}/${i + 1}`));
    if (!gone.error) await client.from(table).update({ state: "removed", hashes: null }).eq("id", f.id);
  }
}
