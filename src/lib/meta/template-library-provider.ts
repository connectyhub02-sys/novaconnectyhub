import "server-only";
import { createHmac } from "node:crypto";
import { loadMetaGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PreviewError, type LibraryTemplate, type AccountTemplate } from "./template-library-policy";

export async function provider(client: SupabaseClient, organization: string, sender: string) {
  if (!/^\d{5,30}$/.test(sender)) throw new PreviewError("Selecione um número conectado.");
  const connection = await client.from("meta_whatsapp_connections").select("waba_id,encrypted_token").eq("organization_id", organization).eq("phone_number_id", sender).eq("status", "connected").maybeSingle();
  if (connection.error || !connection.data) throw new PreviewError("O número não está conectado a esta empresa.", 404);
  const config = await loadMetaGuidedOAuthConfig({ client });
  const token = decryptCredentialValue(connection.data.encrypted_token);
  const waba = connection.data.waba_id;
  if (!/^\d{5,30}$/.test(waba)) throw new PreviewError("Conta WhatsApp inválida.", 503);
  async function graph<T>(path: "message_template_library" | "templates", query: Record<string, string> = {}, body?: unknown): Promise<T> {
    const url = new URL(`https://graph.facebook.com/${config.graphVersion}/${path === "templates" ? `${waba}/message_templates` : path}`);
    for (const [key, value] of Object.entries(query)) if (value) url.searchParams.set(key, value);
    url.searchParams.set("appsecret_proof", createHmac("sha256", config.appSecret).update(token).digest("hex"));
    let response: Response;
    try { response = await fetch(url, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}), cache: "no-store", signal: AbortSignal.timeout(20000) }); }
    catch { throw new PreviewError(body ? "A Meta não confirmou o resultado. Atualize Meus modelos antes de tentar criar novamente." : "A Meta demorou para responder. Tente atualizar a biblioteca.", 502, !!body); }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || data.error) {
      const code = typeof data?.error?.code === "number" ? data.error.code : response.status;
      const uncertain = !!body && (response.status >= 500 || response.status === 408 || !data);
      const message = code === 190 ? "A conexão com a Meta expirou. Reconecte o número no painel e volte aqui." : [10, 200].includes(code) ? "A Meta não liberou acesso à biblioteca para esta conexão. Confira as permissões do número." : `A Meta recusou a operação (código ${code}). Confira os dados e a conexão da conta.`;
      throw new PreviewError(uncertain ? "Resultado não confirmado pela Meta. Atualize Meus modelos antes de tentar novamente." : message, 502, uncertain);
    }
    return data as T;
  }
  function page<T>(data: { data: T[]; paging?: { next?: string; cursors?: { after?: string } } }) {
    if (!Array.isArray(data.data)) throw new PreviewError("A Meta retornou uma lista inválida.", 502);
    const after = data.paging?.next ? data.paging?.cursors?.after : undefined;
    if (data.paging?.next && !after) throw new PreviewError("A Meta retornou uma paginação incompleta. Tente novamente.", 502);
    // Expose only opaque cursors; never forward provider URLs containing credentials.
    return { data: data.data, after: after || null };
  }
  return {
    async library(query: Record<string, string>) {
      const result = page(await graph<{ data: LibraryTemplate[] }>("message_template_library", { limit: "24", ...query }));
      const data = result.data.map(t => ({ id: t.id, name: t.name, language: t.language, category: t.category, topic: t.topic, usecase: t.usecase, header: typeof t.header === "string" ? t.header : undefined, header_format: t.header_format, header_param_types: t.header_param_types, body: t.body, footer: t.footer, body_params: t.body_params, body_param_types: t.body_param_types, buttons: t.buttons?.map(b => ({ type: b.type, text: b.text, url: b.url, phone_number: b.phone_number })) }));
      if (data.some(t => !t.id || !t.name || typeof t.body !== "string")) throw new PreviewError("A Meta retornou um modelo em formato não reconhecido.", 502);
      return { data, after: result.after };
    },
    async templates(query: Record<string, string> = {}) {
      return page(await graph<{ data: AccountTemplate[] }>("templates", { fields: "id,name,status,language,category,components", limit: "50", ...query }));
    },
    async create(payload: unknown) {
      const result = await graph<{ id: string; status: string; category: string }>("templates", {}, payload);
      if (!result.id || !result.status) throw new PreviewError("A Meta recebeu a solicitação, mas não informou o status. Atualize Meus modelos antes de tentar novamente.", 502, true);
      return { id: result.id, status: result.status, category: result.category };
    },
  };
}
