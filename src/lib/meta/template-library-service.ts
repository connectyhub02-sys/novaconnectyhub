import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { provider } from "./template-library-provider";
import { PreviewError, creationPayload } from "./template-library-policy";
import {officialConnection} from "./whatsapp-cloud";
import {trackTemplateReview} from "./template-review";
export type LibraryAccess = { client: SupabaseClient; organizationId: string; actorId: string };
export async function readTemplateLibrary(auth: LibraryAccess, params: URLSearchParams) {
  const action = params.get("action") || "library";
  if (!["library", "templates"].includes(action)) throw new PreviewError("Consulta inválida.");
  const after = params.get("after") || "";
  if (after.length > 4096) throw new PreviewError("Página inválida.");
  const api = await provider(auth.client, auth.organizationId, params.get("sender") || "");
  if (action === "templates") return api.templates({ after });
  const language = params.get("language") || "pt_BR", search = params.get("search") || "";
  if (!/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language) || search.length > 150) throw new PreviewError("Idioma ou busca inválidos.");
  return api.library({ language, search, after });
}
export async function createLibraryTemplate(auth: LibraryAccess, sender: string, body: Record<string, unknown>, source: "localhost_preview" | "panel") {
  if (typeof body.libraryName !== "string" || !/^[a-zA-Z0-9_]{1,512}$/.test(body.libraryName) || typeof body.language !== "string" || !/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(body.language)) throw new PreviewError("Selecione um modelo da biblioteca oficial.");
  const api = await provider(auth.client, auth.organizationId, sender);
  const library = await api.library({ name: body.libraryName, language: body.language });
  const selected = library.data.find(t => t.name === body.libraryName && t.language === body.language);
  if (!selected) throw new PreviewError("O modelo não está mais disponível nesse idioma. Atualize a biblioteca.", 409);
  const payload = creationPayload(selected, body);
  const existing = await api.templates({ name: payload.name });
  if (existing.data.some(t => t.name === payload.name)) throw new PreviewError("Já existe um modelo com esse nome. Consulte Meus modelos ou escolha outro nome.", 409);
  const audit = await auth.client.from("maintenance_audit_logs").insert({ actor_id: auth.actorId, event_type: "meta.template_library.create_requested", target_table: "meta_whatsapp_connections", target_id: auth.organizationId, metadata: { template_name: payload.name, library_template_name: selected.name, language: selected.language, phone_number_id: sender, source } });
  if (audit.error) throw new PreviewError("Não foi possível registrar a solicitação. Nenhum modelo foi criado.", 503);
  const result = await api.create(payload);
  let auditPending = false;
  try {
    const receipt = await auth.client.from("maintenance_audit_logs").insert({ actor_id: auth.actorId, event_type: "meta.template_library.created", target_table: "meta_whatsapp_connections", target_id: auth.organizationId, metadata: { template_id: result.id, status: result.status, template_name: payload.name, source } });
    auditPending = !!receipt.error;
  } catch { auditPending = true; }
  let tracking:Awaited<ReturnType<typeof trackTemplateReview>>={monitoring:false,notification:"unavailable"};
  try {const connection=await officialConnection(auth.client,auth.organizationId,sender);if(connection)tracking=await trackTemplateReview(auth.client,connection,{...result,name:payload.name,language:payload.language});}catch{}
  return { ...result, name: payload.name, language: payload.language, auditPending,...tracking };
}
