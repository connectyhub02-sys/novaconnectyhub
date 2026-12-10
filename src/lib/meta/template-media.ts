import "server-only";
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { assertStorageUploadAllowed, recordOrganizationStorageUsage } from "@/lib/storage/quotas";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { cloudRequest, officialSettings, type OfficialConnection } from "./whatsapp-cloud";
import type { OfficialTemplate } from "./whatsapp-workspace-policy";
import { assetIdPattern, mediaTemplatePayload, parseMediaTemplate, templateDefinition, templateImageCount, templateImageMaxBytes, type TemplateImage } from "./template-media-policy";
import { templateMediaProvider } from "./template-media-provider";

const bucket = "meta-template-media";
const assetsTable = "meta_whatsapp_template_media";
const bindingsTable = "meta_whatsapp_template_bindings";
type Asset = {id: string; organization_id: string; waba_id: string; object_path: string; filename: string; mime_type: string; byte_size: number; sha256: string; media_id: string | null; media_phone_id: string | null; media_uploaded_at: string | null};
type Binding = {id: string; name: string; language: string; template_id: string | null; asset_ids: string[]; definition: string; request_key: string; request_hash: string; state: string};
export class TemplateSubmissionError extends Error { constructor(message: string, public uncertain = false) { super(message); } }

function scoped(client: SupabaseClient, table: string, connection: OfficialConnection) {
  return client.from(table).select("*").eq("organization_id", connection.organization_id).eq("waba_id", connection.waba_id);
}
export function imagePreview(asset: Pick<Asset, "id" | "filename">, sender: string, admin: boolean): TemplateImage {
  return {id: asset.id, filename: asset.filename, previewUrl: `/api/dashboard/integrations/meta/whatsapp/template-media?sender=${encodeURIComponent(sender)}&id=${asset.id}${admin ? "&admin=1" : ""}`};
}
export async function templateImageAsset(client: SupabaseClient, connection: OfficialConnection, id: string) {
  if (!assetIdPattern.test(id)) throw new Error("Imagem inválida.");
  const row = await scoped(client, assetsTable, connection).eq("id", id).maybeSingle<Asset>();
  if (row.error || !row.data) throw new Error("Imagem não encontrada nesta conta.");
  return row.data;
}
async function original(client: SupabaseClient, asset: Asset) {
  const result = await client.storage.from(bucket).download(asset.object_path);
  if (result.error || !result.data || result.data.size !== Number(asset.byte_size) || result.data.size > templateImageMaxBytes) throw new Error("Não foi possível recuperar a imagem salva do modelo.");
  const bytes = Buffer.from(await result.data.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== asset.sha256) throw new Error("A imagem salva não passou na verificação de integridade.");
  return new File([bytes], asset.filename, {type: asset.mime_type});
}
export async function readTemplateImage(client: SupabaseClient, connection: OfficialConnection, id: string) {
  return original(client, await templateImageAsset(client, connection, id));
}
export async function storeTemplateImage(client: SupabaseClient, connection: OfficialConnection, actor: string, file: File) {
  if (!["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > templateImageMaxBytes) throw new Error("Selecione uma imagem JPG ou PNG de até 5 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const metadata = await sharp(bytes, {limitInputPixels: 40000000}).metadata().catch(() => null);
  if (!metadata || !["jpeg", "png"].includes(metadata.format || "") || (metadata.pages || 1) !== 1 || `image/${metadata.format}` !== file.type) throw new Error("O arquivo precisa ser uma imagem JPG ou PNG válida, sem animação.");
  await assertStorageUploadAllowed({client, organizationId: connection.organization_id, category: "other", files: [{fileName: file.name, contentType: file.type, sizeBytes: file.size}]});
  const id = randomUUID(), filename = file.name.replace(/[\r\n"\\/]/g, "_").slice(0, 120) || "imagem.jpg";
  const objectPath = `${connection.organization_id}/${connection.waba_id}/${id}.${metadata.format === "png" ? "png" : "jpg"}`;
  const uploaded = await client.storage.from(bucket).upload(objectPath, bytes, {contentType: file.type, upsert: false});
  if (uploaded.error) throw new Error("Não foi possível guardar a imagem. Tente novamente.");
  const saved = await client.from(assetsTable).insert({id, organization_id: connection.organization_id, waba_id: connection.waba_id, object_path: objectPath, filename, mime_type: file.type, byte_size: file.size, sha256: createHash("sha256").update(bytes).digest("hex"), created_by: actor});
  if (saved.error) { await client.storage.from(bucket).remove([objectPath]); throw new Error("Não foi possível vincular a imagem à conta."); }
  // The original remains private and is accounted once, independently of Meta reuploads.
  try { await recordOrganizationStorageUsage({client, organizationId: connection.organization_id, category: "other", bytes: file.size, fileCount: 1, metadata: {source: "meta_template", asset_id: id}}); }
  catch {
    await client.from(assetsTable).delete().eq("id", id).eq("organization_id", connection.organization_id);
    await client.storage.from(bucket).remove([objectPath]);
    throw new Error("Não foi possível registrar o armazenamento da imagem. Tente novamente.");
  }
  return {id, filename};
}

export async function createMediaTemplate(client: SupabaseClient, connection: OfficialConnection, actor: string, body: Record<string, unknown>, transform = (payload: ReturnType<typeof mediaTemplatePayload>) => payload) {
  const draft = parseMediaTemplate(body);
  if (!draft.assetIds.length) throw new Error("Selecione as imagens do modelo.");
  const requestKey = String(body.requestKey || "");
  if (!assetIdPattern.test(requestKey)) throw new Error("Identificador de criação inválido. Reabra o editor.");
  const assetMap = new Map<string, Asset>();
  for (const id of new Set(draft.assetIds)) assetMap.set(id, await templateImageAsset(client, connection, id));
  const definition = templateDefinition(transform(mediaTemplatePayload(draft, Object.fromEntries(draft.assetIds.map(id => [id, "4:definition_only"])))).components);
  const hash = createHash("sha256").update(JSON.stringify(draft)).digest("hex");
  const existing = await scoped(client, bindingsTable, connection).eq("name", draft.base.name).eq("language", draft.base.language).maybeSingle<Binding>();
  if (existing.error) throw new Error("Não foi possível conferir o modelo anterior.");
  let bindingId = existing.data?.id;
  if (existing.data) {
    if (existing.data.state !== "failed") {
      if (existing.data.request_key !== requestKey || existing.data.request_hash !== hash) throw new Error("Já existe uma criação com esse nome. Confira Meus modelos ou use outro nome.");
      if (existing.data.template_id) {
        const config = await officialSettings(client);
        const current = await cloudRequest<{id: string; status: string}>(config, decryptCredentialValue(connection.encrypted_token), existing.data.template_id, undefined, {fields: "id,status"});
        return {...current, reconciled: true};
      }
      throw new TemplateSubmissionError("Criação em conferência. Abra Meus modelos antes de tentar novamente; não é necessário reenviar as imagens.", true);
    }
    const claimed = await client.from(bindingsTable).update({state: "preparing", request_key: requestKey, request_hash: hash, definition, asset_ids: draft.assetIds, updated_at: new Date().toISOString()}).eq("id", bindingId!).eq("state", "failed").select("id").maybeSingle();
    if (claimed.error || !claimed.data) throw new TemplateSubmissionError("Este modelo já está sendo processado. Confira Meus modelos.", true);
  } else {
    // Reject pre-existing names before binding our originals to an unrelated template.
    const config = await officialSettings(client);
    const found = await cloudRequest<{data: OfficialTemplate[]}>(config, decryptCredentialValue(connection.encrypted_token), `${connection.waba_id}/message_templates`, undefined, {name: draft.base.name, fields: "id,name,language", limit: "100"});
    if (found.data?.some(t => t.name === draft.base.name && t.language === draft.base.language)) throw new Error("Já existe um modelo com esse nome na Meta. Escolha outro nome.");
    bindingId = randomUUID();
    const inserted = await client.from(bindingsTable).insert({id: bindingId, organization_id: connection.organization_id, waba_id: connection.waba_id, name: draft.base.name, language: draft.base.language, asset_ids: draft.assetIds, definition, request_key: requestKey, request_hash: hash, state: "preparing", created_by: actor});
    if (inserted.error) throw new TemplateSubmissionError("Já há uma criação com esse nome ou não foi possível registrar a solicitação. Confira Meus modelos.", true);
  }
  let posted = false;
  try {
    const provider = await templateMediaProvider(client, connection), handles: Record<string, string> = {};
    for (const [id, asset] of assetMap) handles[id] = await provider.sample(await original(client, asset));
    const payload = transform(mediaTemplatePayload(draft, handles)), config = await officialSettings(client);
    posted = true;
    const result = await cloudRequest<{id: string; status: string}>(config, decryptCredentialValue(connection.encrypted_token), `${connection.waba_id}/message_templates`, payload);
    if (!/^\d+$/.test(String(result.id)) || typeof result.status !== "string") throw new TemplateSubmissionError("A Meta recebeu a solicitação, mas o resultado precisa ser conferido em Meus modelos.", true);
    const saved = await client.from(bindingsTable).update({template_id: String(result.id), state: "submitted", updated_at: new Date().toISOString()}).eq("id", bindingId!);
    return {...result, mediaSaved: true, auditPending: !!saved.error};
  } catch (error) {
    const uncertain = posted && (!(error instanceof Error) || !("uncertain" in error) || error.uncertain !== false);
    await client.from(bindingsTable).update({state: uncertain ? "uncertain" : "failed", updated_at: new Date().toISOString()}).eq("id", bindingId!);
    throw new TemplateSubmissionError(uncertain ? "A resposta da Meta não foi confirmada. Confira Meus modelos antes de tentar novamente. As imagens continuam salvas." : error instanceof Error ? error.message : "Falha ao enviar o modelo.", uncertain);
  }
}

async function bindingAssets(client: SupabaseClient, connection: OfficialConnection, template: OfficialTemplate) {
  const count = templateImageCount(template);
  if (!count) return [];
  const result = await scoped(client, bindingsTable, connection).eq("name", template.name).eq("language", template.language).maybeSingle<Binding>();
  const binding = result.data;
  if (result.error || !binding || !["submitted", "preparing", "uncertain"].includes(binding.state) || binding.definition !== templateDefinition(template.components) || (binding.template_id && binding.template_id !== template.id) || binding.asset_ids.length !== count) throw new Error("As imagens deste modelo não estão vinculadas à versão aprovada. Crie o modelo com imagens pelo estúdio para reutilizá-las automaticamente.");
  if (!binding.template_id) {
    const reconciled = await client.from(bindingsTable).update({template_id: template.id, state: "submitted", updated_at: new Date().toISOString()}).eq("id", binding.id).is("template_id", null);
    if (reconciled.error) throw new Error("Não foi possível confirmar o vínculo das imagens.");
  }
  const rows = await scoped(client, assetsTable, connection).in("id", binding.asset_ids).returns<Asset[]>();
  if (rows.error) throw new Error("Não foi possível recuperar as imagens do modelo.");
  return binding.asset_ids.map(id => { const asset = rows.data.find(a => a.id === id); if (!asset) throw new Error("Uma imagem do modelo não foi encontrada."); return asset; });
}

export async function attachTemplateImages(client: SupabaseClient, connection: OfficialConnection, templates: OfficialTemplate[], admin: boolean) {
  const enriched: OfficialTemplate[] = [];
  for (let offset = 0; offset < templates.length; offset += 8) enriched.push(...await Promise.all(templates.slice(offset, offset + 8).map(async template => {
    if (!templateImageCount(template)) return template;
    try { const assets = await bindingAssets(client, connection, template); return {...template, media: {ready: true, assets: assets.map(a => imagePreview(a, connection.phone_number_id, admin))}}; }
    catch (e) { return {...template, media: {ready: false, assets: [], error: e instanceof Error ? e.message : "Imagens indisponíveis."}}; }
  })));
  return enriched;
}

/** Local image asset IDs of an approved template, in send order (for the chat preview). */
export async function templateImageAssetIds(client: SupabaseClient, connection: OfficialConnection, template: OfficialTemplate) {
  return (await bindingAssets(client, connection, template)).map(a => a.id);
}

/** Maps Meta media IDs already used in sent templates back to the stored originals. */
export async function templateAssetsByMediaId(client: SupabaseClient, organizationId: string, mediaIds: string[]) {
  const ids = [...new Set(mediaIds.filter(id => /^\d{5,40}$/.test(id)))];
  if (!ids.length) return new Map<string, string>();
  const rows = await client.from(assetsTable).select("id,media_id").eq("organization_id", organizationId).in("media_id", ids);
  if (rows.error) return new Map<string, string>();
  return new Map((rows.data as Array<{id: string; media_id: string}>).map(r => [r.media_id, r.id]));
}

/** Validate at review/start without uploading anything; create a fresh Meta media ID only when sending. */
export async function templateImagesForSend(client: SupabaseClient, connection: OfficialConnection, template: OfficialTemplate, upload: boolean) {
  const assets = await bindingAssets(client, connection, template);
  if (!upload) return assets.map(a => a.id);
  const ids: string[] = [], reused = new Map<string, string>();
  for (const asset of assets) {
    if (reused.has(asset.id)) { ids.push(reused.get(asset.id)!); continue; }
    let id = asset.media_id;
    const age = Date.now() - Date.parse(asset.media_uploaded_at || "");
    if (!id || asset.media_phone_id !== connection.phone_number_id || !Number.isFinite(age) || age < 0 || age >= 20 * 86400000) {
      const provider = await templateMediaProvider(client, connection);
      id = await provider.message(await original(client, asset));
      const saved = await client.from(assetsTable).update({media_id: id, media_phone_id: connection.phone_number_id, media_uploaded_at: new Date().toISOString()}).eq("id", asset.id).eq("organization_id", connection.organization_id);
      if (saved.error) throw new Error("Mídia recebida pela Meta, mas o vínculo não foi salvo. Tente novamente.");
    }
    ids.push(id); reused.set(asset.id, id);
  }
  return ids;
}
