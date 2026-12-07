import "server-only";
import { createHmac } from "node:crypto";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { MetaCloudError, officialSettings, type OfficialConnection } from "./whatsapp-cloud";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function templateMediaProvider(client: SupabaseClient, connection: OfficialConnection) {
  const config = await officialSettings(client);
  const token = decryptCredentialValue(connection.encrypted_token);
  const base = `https://graph.facebook.com/${config.graphVersion}/`;
  const proof = createHmac("sha256", config.appSecret).update(token).digest("hex");
  async function request(url: URL, init: RequestInit) {
    url.searchParams.set("appsecret_proof", proof);
    let response: Response;
    try { response = await fetch(url, { ...init, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(60000) }); }
    catch { throw new MetaCloudError("upload_indeterminado", true); }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || data.error) throw new MetaCloudError(String(data?.error?.code || response.status), response.status >= 500 || !data);
    return data;
  }
  return {
    async sample(file: File): Promise<string> {
      const url = new URL(`${base}${config.appId}/uploads`);
      url.searchParams.set("file_name", file.name); url.searchParams.set("file_length", String(file.size)); url.searchParams.set("file_type", file.type);
      const session = await request(url, {method: "POST", headers: {Authorization: `Bearer ${token}`}});
      if (typeof session.id !== "string" || !session.id.startsWith("upload:") || session.id.length > 4096) throw new Error("A Meta não iniciou o envio da amostra.");
      const uploadUrl = new URL(`${base}${session.id}`);
      if (uploadUrl.origin !== "https://graph.facebook.com" || !uploadUrl.pathname.startsWith(`/${config.graphVersion}/upload:`) || uploadUrl.hash) throw new Error("Sessão de upload inválida.");
      const result = await request(uploadUrl, {method: "POST", headers: {Authorization: `OAuth ${token}`, file_offset: "0", "Content-Type": "application/octet-stream"}, body: file});
      if (typeof result.h !== "string" || !/^\d+:/.test(result.h) || result.h.length > 8192) throw new Error("A Meta não confirmou a amostra.");
      return result.h;
    },
    async message(file: File): Promise<string> {
      const form = new FormData(); form.append("messaging_product", "whatsapp"); form.append("type", file.type); form.append("file", file);
      const result = await request(new URL(`${base}${connection.phone_number_id}/media`), {method: "POST", headers: {Authorization: `Bearer ${token}`}, body: form});
      if (!/^\d{5,40}$/.test(String(result.id))) throw new Error("A Meta não confirmou a mídia para envio.");
      return String(result.id);
    },
  };
}
