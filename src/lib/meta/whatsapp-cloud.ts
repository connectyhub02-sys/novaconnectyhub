import "server-only";
import {assertNotSender,metaErrorDiagnostic,type MetaErrorDiagnostic} from './provider-error';
import {cachedOfficialTemplates,invalidateOfficialTemplates} from "./template-cache";
import { authenticationCode, authenticationComponents, authenticationTemplate } from "./authentication-policy";
import { templateDefinition } from "./template-media-policy";
import { templateParameters, templateVisibleText, replyButtons, type OfficialTemplate } from "./whatsapp-workspace-policy";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { interactiveList } from "./interaction-policy";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMetaGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { decryptCredentialValue, encryptCredentialValue } from "@/lib/security/credentials-crypto";
import { officialAssetId, officialPhone, serviceWindowOpen, templateInput } from "./whatsapp-policy";
import { collectOutboundLinks } from "@/lib/whatsapp/outbound-links";
import { recipientAliases, recipientIdentity, recordRecipientIdentity } from "./whatsapp-recipient";
import { coexistenceInstanceConflict, officialSignupMode, selectOfficialSignupPhone, type SignupPhone } from "./whatsapp-signup-mode";
import { expectedMessageCategory } from "./message-billing-policy";
import { linkOfficialMessageCharge, recordOfficialMessagePricing, releaseOfficialMessageCharge, reserveOfficialMessageCharge } from "./message-billing";

export type OfficialConnection = { billing_mode?: string; coexistence?: boolean; organization_id: string; waba_id: string; phone_number_id: string; display_phone: string; verified_name: string; encrypted_token: string; permissions: string[]; status: string; connected_at: string; webhook_at: string | null; webhook_subscribed: boolean };
export type MetaTemplate = OfficialTemplate;
export class MetaCloudError extends Error {
  constructor(public code: string, public uncertain = false, public retryAfterSeconds = 300, public diagnostic?:MetaErrorDiagnostic) {
    const reason=code==='100'?'A Meta rejeitou um parâmetro do envio.':code==='131021'?'O destinatário é o próprio número remetente.':code==='131048'?'A Meta restringiu os envios deste número. Confira os limites e a qualidade da conta em Meus números.':code==='131049'?'A Meta restringiu a entrega de marketing para este destinatário.':`Meta recusou a operação (${code}).`;
    super(code === "80008" ? "A Meta limitou temporariamente as consultas desta conta. Aguarde antes de retomar os envios." : code === "131042" ? "A Meta recusou o envio por falta de método de pagamento. Adicione um cartão de crédito na sua conta da Meta (Chat Meta → Adicionar cartão na Meta)." : `${reason} Código ${code}.${diagnostic?.error_data.details ? ` Detalhe da Meta: ${diagnostic.error_data.details}` : ''}`);
  }
}
export async function officialSettings(client: SupabaseClient) {
  const config = await loadMetaGuidedOAuthConfig({ client });
  const result = await client.from("integration_credentials").select("env_name, encrypted_value").eq("scope", "platform").is("organization_id", null).eq("integration_id", "meta").in("env_name", ["META_WHATSAPP_LOGIN_CONFIG_ID", "META_WHATSAPP_ACCESS_TOKEN", "META_WHATSAPP_WABA_ID", "META_WHATSAPP_PHONE_NUMBER_ID"]);
  if (result.error) throw new Error("Não foi possível consultar o cofre Meta.");
  const values = new Map<string,string>();
  for (const row of result.data ?? []) values.set(row.env_name, decryptCredentialValue(row.encrypted_value));
  return { ...config, signupConfigId: values.get("META_WHATSAPP_LOGIN_CONFIG_ID") ?? "", pilotToken: values.get("META_WHATSAPP_ACCESS_TOKEN") ?? "", pilotWaba: values.get("META_WHATSAPP_WABA_ID") ?? "", pilotPhone: values.get("META_WHATSAPP_PHONE_NUMBER_ID") ?? "" };
}

export async function cloudRequest<T>(config: {graphVersion:string;appSecret:string}, token: string, path: string, body?: unknown, query: Record<string,string> = {}, privateValues:string[] = [], remove = false): Promise<T> {
  if (!/^(?:\d{5,30}|debug_token|oauth)(?:\/[a-z_]+)?$/.test(path)) throw new Error("Caminho Meta inválido.");
  const url = new URL(`https://graph.facebook.com/${config.graphVersion}/${path}`);
  for (const [key,value] of Object.entries(query)) url.searchParams.set(key,value);
  url.searchParams.set("appsecret_proof", createHmac("sha256", config.appSecret).update(token).digest("hex"));
  let response: Response;
  try { response = await fetch(url, { method: remove ? "DELETE" : body ? "POST" : "GET", redirect:"error", headers: { Authorization: `Bearer ${token}`, "Content-Type":"application/json" }, ...(body ? {body:JSON.stringify(body)} : {}), cache:"no-store", signal:AbortSignal.timeout(20000) }); }
  catch { throw new MetaCloudError("conexão_indeterminada", true); }
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.error || !data) throw new MetaCloudError(String(data?.error?.code ?? response.status), response.status >= 500 || response.status === 408 || !data, metaRetryDelay(response.headers),metaErrorDiagnostic(data?.error,{httpStatus:response.status,endpoint:path,method:remove?'DELETE':body?'POST':'GET',secrets:[token,config.appSecret,query.input_token||'',query.access_token||'',url.searchParams.get('appsecret_proof')||'',...privateValues]}));
  return data as T;
}

export function metaRetryDelay(headers:Headers,now=Date.now()) {
  const retry=headers.get("retry-after");
  let seconds=retry ? (/^\d+$/.test(retry)?Number(retry):Math.ceil((Date.parse(retry)-now)/1000)) : 0;
  try {
    const usage=JSON.parse(headers.get("x-business-use-case-usage")||"{}");
    for(const entries of Object.values(usage))if(Array.isArray(entries))for(const entry of entries)seconds=Math.max(seconds||0,Number(entry.estimated_time_to_regain_access||0)*60);
  } catch {}
  return Math.max(60,Math.min(86400,Number.isFinite(seconds)&&seconds>0?seconds:300));
}

export async function cloudList<T>(config: {graphVersion:string;appSecret:string}, token: string, path: string, query: Record<string,string> = {}) {
  const all: T[] = []; let after = "";
  for (let page = 0; page < 20; page++) {
    const result = await cloudRequest<{data:T[];paging?:{next?:string;cursors?:{after?:string}}}>(config,token,path,undefined,{...query,limit:"100",...(after ? {after} : {})});
    if (!Array.isArray(result.data)) throw new Error("Resposta Meta sem lista de ativos.");
    all.push(...result.data);
    if (!result.paging?.next) return all;
    const next = result.paging.cursors?.after;
    if (!next || next === after) throw new Error("Paginação Meta inválida.");
    after = next;
  }
  throw new Error("Lista Meta excedeu o limite de consulta. Refine os ativos da conexão.");
}

export async function officialConnection(client: SupabaseClient, organizationId: string, sender?: string) {
  let query = client.from("meta_whatsapp_connections").select("*").eq("organization_id",organizationId).eq("status","connected");
  if(sender) query=query.eq("phone_number_id",officialAssetId(sender));
  const result = await query.order("connected_at",{ascending:true}).limit(1).maybeSingle<OfficialConnection>();
  if (result.error) throw new Error("Não foi possível consultar a conexão oficial.");
  return result.data;
}

export async function connectOfficial(client: SupabaseClient, organizationId: string, actorId: string, token: string, wabaValue: unknown, phoneValue: unknown, modeValue: unknown = "cloud") {
  const wabaId = officialAssetId(wabaValue), mode = officialSignupMode(modeValue);
  const phoneId = phoneValue === undefined || phoneValue === null || phoneValue === "" ? undefined : officialAssetId(phoneValue);
  const config = await officialSettings(client);
  const debug = await cloudRequest<{data:{app_id:string;is_valid:boolean;scopes:string[]}}>(config,`${config.appId}|${config.appSecret}`,"debug_token",undefined,{input_token:token});
  if (!debug.data?.is_valid || debug.data.app_id !== config.appId || !["whatsapp_business_messaging","whatsapp_business_management"].every(p=>debug.data.scopes?.includes(p))) throw new Error("Token não pertence ao app ou falta autorização de mensagens/gerenciamento WhatsApp.");
  const phones = await cloudList<SignupPhone>(config,token,`${wabaId}/phone_numbers`,{fields:"id,display_phone_number,verified_name,is_on_biz_app,platform_type"});
  const {phone,coexistence} = selectOfficialSignupPhone(phones,phoneId,mode);
  const digits = officialPhone(phone.display_phone_number);
  if (coexistence) {
    // This company's own QR attendance on the same number is the purpose of coexistence;
    // another company's active QR instance or the API pilot binding is not.
    const instances = await client.from("whatsapp_instances").select("organization_id,phone_number,status").like("phone_number",`%${digits.slice(-4)}`);
    if (instances.error) throw new Error("Não foi possível conferir o atendimento por QR deste número.");
    if (coexistenceInstanceConflict(instances.data ?? [],organizationId,digits)) throw new Error("Este número está conectado por QR em outra empresa. Revise antes de continuar.");
    const api = await client.from("connectyhub_meta_coexistence").select("id").or(`waba_id.eq.${wabaId},phone_number_id.eq.${phone.id}`).limit(1);
    if (api.error || api.data?.length) throw new Error("Número já vinculado a uma integração por API. Revise o vínculo antes de continuar.");
  } else {
    const separate = await client.rpc("meta_whatsapp_number_separate",{p_phone:digits});
    if (separate.error || separate.data !== true) throw new Error("Use um número separado do atendimento UAZAPI ou escolha a opção de número que já usa no app WhatsApp Business.");
  }
  const saved = await client.rpc("connect_meta_whatsapp_sender",{p_org:organizationId,p_sender:phone.id,p_waba:wabaId,p_phone:phone.display_phone_number,p_name:phone.verified_name,p_token:encryptCredentialValue(token),p_permissions:debug.data.scopes,p_actor:actorId});
  if (saved.error) throw new Error("Número já pertence a outra empresa ou não foi possível salvar a conexão.");
  const flagged = await client.from("meta_whatsapp_connections").update(coexistence ? {coexistence:true,coexistence_linked_at:new Date().toISOString(),history_sync_state:null,contacts_sync_state:null} : {coexistence:false}).eq("organization_id",organizationId).eq("phone_number_id",phone.id);
  if (flagged.error) throw new Error("Conexão salva, mas o tipo de número não foi registrado. Reconecte para concluir.");
  // WABA subscription is an explicit part of connecting the account. Coexistence never calls /register.
  const subscription = await cloudRequest<{success:boolean}>(config,token,`${wabaId}/subscribed_apps`,{});
  if (!subscription.success) throw new Error("Conexão salva, mas a Meta não confirmou a assinatura do webhook. Reconecte para tentar novamente.");
  const activated = await client.from("meta_whatsapp_connections").update({webhook_subscribed:true}).eq("organization_id",organizationId).eq("phone_number_id",phone.id);
  if (activated.error) throw new Error("Assinatura confirmada; reconecte para concluir o registro local.");
  await client.from("maintenance_audit_logs").insert({actor_id:actorId,event_type:"meta.whatsapp.connected",target_table:"meta_whatsapp_connections",target_id:organizationId,metadata:{waba_id:wabaId,phone_number_id:phone.id,coexistence}});
  if (!coexistence) return { displayPhone:phone.display_phone_number, verifiedName:phone.verified_name, coexistence };
  // Webhooks are subscribed first so the shared contacts/history reach us.
  const sync = { contacts: await requestCoexistenceSync(client,config,token,phone.id,"smb_app_state_sync"), history: await requestCoexistenceSync(client,config,token,phone.id,"history") };
  return { displayPhone:phone.display_phone_number, verifiedName:phone.verified_name, coexistence, sync };
}

// Meta accepts each sync once, within 24h of onboarding. Claimed before the call and
// never retried automatically when the outcome is unknown.
async function requestCoexistenceSync(client: SupabaseClient, config: {graphVersion:string;appSecret:string}, token: string, phoneId: string, type: "smb_app_state_sync"|"history") {
  const field = type === "history" ? "history_sync_state" : "contacts_sync_state";
  const claimed = await client.from("meta_whatsapp_connections").update({[field]:"requesting"}).eq("phone_number_id",phoneId).eq("coexistence",true).is(field,null).gt("coexistence_linked_at",new Date(Date.now()-24*3600000).toISOString()).select("phone_number_id").maybeSingle();
  if (claimed.error || !claimed.data) return "skipped";
  try {
    await cloudRequest<{request_id?:string}>(config,token,`${phoneId}/smb_app_data`,{messaging_product:"whatsapp",sync_type:type});
    await client.from("meta_whatsapp_connections").update({[field]:"requested"}).eq("phone_number_id",phoneId).eq(field,"requesting");
    return "requested";
  } catch {
    await client.from("meta_whatsapp_connections").update({[field]:"uncertain"}).eq("phone_number_id",phoneId).eq(field,"requesting");
    return "uncertain";
  }
}

export async function listOfficialTemplates(client: SupabaseClient, connection: OfficialConnection) {
  const templates=await cachedOfficialTemplates(client,connection,async()=>cloudList<MetaTemplate>(await officialSettings(client),decryptCredentialValue(connection.encrypted_token),`${connection.waba_id}/message_templates`,{fields:"id,name,status,language,category,components"}));
  if(!JSON.stringify(templates.filter(t=>t.category!=="AUTHENTICATION")).match(/"type":"(?:URL|FLOW)"/))return templates;
  const enriched=await (await import("./template-extras")).attachTemplateExtras(client,connection,templates.filter(t=>t.category!=="AUTHENTICATION"));
  return templates.map(t=>t.category==="AUTHENTICATION"?t:enriched.find(e=>e.id===t.id)??t);
}

export async function createOfficialTemplate(client: SupabaseClient, connection: OfficialConnection, body: Record<string,unknown>, actor?: string) {
  const result=await createOfficialTemplateRequest(client,connection,body,actor);
  await invalidateOfficialTemplates(client,connection.waba_id,connection.organization_id).catch(()=>{});
  const tracking=await(await import("./template-review")).trackTemplateReview(client,connection,{id:String(result.id),status:result.status,name:String(body.name).trim(),language:String(body.language||"pt_BR").trim()});
  return {...result,...tracking};
}
async function createOfficialTemplateRequest(client: SupabaseClient, connection: OfficialConnection, body: Record<string,unknown>, actor?: string) {
  if(body.category === "AUTHENTICATION") return cloudRequest<{id:string;status:string}>(await officialSettings(client),decryptCredentialValue(connection.encrypted_token),`${connection.waba_id}/message_templates`,authenticationTemplate(body));
  if(body.format==="survey"||body.actions!==undefined||body.cardActions!==undefined){
    if(!actor)throw new Error("Sessão obrigatória para criar o modelo.");
    return(await import("./template-extras")).createInteractiveTemplate(client,connection,actor,body);
  }
  if (body.format && body.format !== "text") {
    if (!actor) throw new Error("Sessão obrigatória para salvar a mídia.");
    return (await import("./template-media")).createMediaTemplate(client, connection, actor, body);
  }
  return cloudRequest<{id:string;status:string}>(await officialSettings(client),decryptCredentialValue(connection.encrypted_token),`${connection.waba_id}/message_templates`,templateInput(body));
}

export async function registerOfficialNumber(client: SupabaseClient, connection: OfficialConnection, pin: unknown) {
  if (connection.coexistence) throw new Error("Este número usa o app WhatsApp Business em coexistência e já está ativo. Não registre de novo: isso desconectaria o app do celular.");
  if (typeof pin !== "string" || !/^\d{6}$/.test(pin)) throw new Error("Informe o PIN de seis dígitos da verificação em duas etapas. Ele não será armazenado.");
  const result = await cloudRequest<{success:boolean}>(await officialSettings(client),decryptCredentialValue(connection.encrypted_token),`${connection.phone_number_id}/register`,{messaging_product:"whatsapp",pin});
  if (!result.success) throw new Error("Meta não confirmou o registro do número.");
  return {ok:true};
}

export async function sendOfficialMessage(client: SupabaseClient, connection: OfficialConnection, actorId: string | null, body: Record<string,unknown>, options?: {authentication?: {code: string; expiresAt: string}; beforeSend?: () => Promise<void>}) {
  if (!connection.webhook_subscribed) throw new Error("Reconecte o número para concluir a assinatura dos recibos antes de enviar.");
  const phone = officialPhone(body.phone), key = String(body.requestKey ?? "");
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(key)) throw new Error("Identificador do envio obrigatório.");
  const type = String(body.type ?? "text");
  if(!["template","text","interactive","image","audio","video","document"].includes(type))throw new Error("Tipo de mensagem inválido.");
  const org = connection.organization_id;
  const hashData = JSON.stringify([connection.phone_number_id,phone,type,body.text,body.templateName,body.language,body.parameters,body.buttons,body.mediaId,...(body.list!==undefined?[body.list]:[]), ...(options?.authentication ? [options.authentication] : [])]);
  const hash = options?.authentication ? createHmac("sha256", requiredOtpHashKey()).update(hashData).digest("hex") : createHash("sha256").update(hashData).digest("hex");
  const existing = await client.from("meta_whatsapp_messages").select("id,status,request_hash").eq("organization_id",org).eq("request_key",key).maybeSingle();
  if (existing.error) throw new Error("Não foi possível conferir o envio anterior.");
  if (existing.data) {
    if (existing.data.request_hash !== hash) throw new Error("Identificador já usado para outra mensagem.");
    return existing.data;
  }
  assertNotSender(connection.display_phone,[phone]);
  if(body.campaignId!==undefined){
    if(typeof body.campaignId!=="string"||!/^[0-9a-f-]{36}$/i.test(body.campaignId))throw new Error("Campanha inválida.");
    const campaign=await client.from("meta_whatsapp_campaigns").select("id").eq("organization_id",org).eq("phone_number_id",connection.phone_number_id).eq("id",body.campaignId).maybeSingle();
    if(campaign.error||!campaign.data)throw new Error("Campanha não encontrada nesta conta e número.");
  }
  const identity=recipientIdentity(phone,await recipientAliases(client,org,connection.phone_number_id,[phone]));
  assertNotSender(connection.display_phone,identity.phones);
  const contact = await client.from("meta_whatsapp_contacts").select("*").eq("organization_id",org).in("phone",identity.phones);
  if (contact.error) throw new Error("Não foi possível conferir o contato.");
  if (contact.data?.some(c=>c.opted_out)) throw new Error("Contato pediu para não receber mensagens.");
  // Respect existing CRM decisions even before the first official message.
  for(const alias of identity.phones) {
    const leads = await client.rpc("meta_whatsapp_contact_allowed",{p_org:org,p_phone:alias});
    if (leads.error) throw new Error("Não foi possível conferir as preferências do lead.");
    if (leads.data !== true) throw new Error("Contato desativado no CRM.");
  }
  const payload: Record<string,unknown> = {messaging_product:"whatsapp",recipient_type:"individual",to:identity.phone,type};
  let content = String(body.text ?? "").trim();
  let templateCategory: string | undefined;
  const links:Array<{id:string;target_url:string;label:string}>=[];
  let survey:OfficialTemplate["survey"];
  let templateRender:{body:string;images:string[]}|undefined;
  if (type === "template") {
    const consentNote = String(body.consentNote ?? "").trim();
    if (body.consent !== true || consentNote.length < 5 || consentNote.length > 500) throw new Error("Registre como o destinatário autorizou o contato.");
    const template = (await listOfficialTemplates(client,connection)).find(t=>t.name===body.templateName && t.language===body.language && t.status==="APPROVED");
    if (!template) throw new Error("Selecione um modelo aprovado pela Meta.");
    templateCategory = template.category;
    if (templateCategory === "AUTHENTICATION" && !options?.authentication) throw new Error("Use o envio individual de autenticação pela API oficial.");
    if (options?.authentication && templateCategory !== "AUTHENTICATION") throw new Error("Selecione um modelo de autenticação aprovado.");
    if(body.expectedTemplate && templateDefinition(template.components)!==templateDefinition(body.expectedTemplate as OfficialTemplate["components"]))throw new Error("O modelo mudou após a revisão da campanha.");
    if (options?.authentication) {
      authenticationCode(options.authentication.code, options.authentication.expiresAt);
      const buttons = template.components.find(c=>c.type==="BUTTONS")?.buttons;
      if (buttons?.length !== 1 || buttons[0].type !== "URL" || !buttons[0].url?.startsWith("https://www.whatsapp.com/otp/code/")) throw new Error("Use um modelo de autenticação com Copiar código.");
      content = "[Código de autenticação ocultado]";
      payload.template = {name:template.name,language:{code:template.language},components:authenticationComponents(options.authentication.code)};
    } else {
    const templateMedia = await import("./template-media");
    const imageIds = await templateMedia.templateImagesForSend(client,connection,template,true);
    const imageAssets = imageIds.length ? await templateMedia.templateImageAssetIds(client,connection,template).catch(()=>[] as string[]) : [];
    const urlTokens:Record<string,string>={};
    for(const [index,url] of Object.entries(template.actionTargets||{})){const id=randomUUID();urlTokens[index]=id;links.push({id,target_url:url,label:template.name});}
    const rendered=templateParameters(template,body.parameters,imageIds,{flowToken:key,urlTokens});
    survey=template.survey;
    content = templateVisibleText(template, rendered.text);
    templateRender = {body: rendered.text, images: imageAssets};
    payload.template = {name:template.name,language:{code:template.language},...(rendered.components.length?{components:rendered.components}:{})};
    payload.templatePreview = template.components;
    }
    const created = await client.from("meta_whatsapp_contacts").upsert({organization_id:org,phone},{onConflict:"organization_id,phone",ignoreDuplicates:true});
    if (created.error) throw new Error("Não foi possível registrar o contato.");
    const consent = await client.from("meta_whatsapp_contacts").update({consent_note:consentNote,consent_at:new Date().toISOString()}).eq("organization_id",org).eq("phone",phone).eq("opted_out",false).select("phone").maybeSingle();
    if (consent.error || !consent.data) throw new Error("Não foi possível registrar o consentimento. Confira se o contato pediu parada.");
  } else {
    const inbound=await client.from("meta_whatsapp_messages").select("occurred_at").eq("organization_id",org).eq("phone_number_id",connection.phone_number_id).in("phone",identity.phones).eq("direction","inbound").order("occurred_at",{ascending:false}).limit(1).maybeSingle();
    if(inbound.error)throw new Error("Não foi possível conferir a janela de atendimento deste número.");
    if (!serviceWindowOpen(inbound.data?.occurred_at ?? null)) throw new Error("Fora da janela de atendimento de 24 horas. Envie um modelo aprovado.");
    if (["text","interactive"].includes(type)) {
      if (!content || content.length > (type==="interactive"?1024:4096)) throw new Error("Texto vazio ou acima do limite do tipo de mensagem.");
      if(type==="interactive")payload.interactive=body.list!==undefined?interactiveList(body.list,content):{type:"button",body:{text:content},action:{buttons:replyButtons(body.buttons)}};
      else payload.text = {body:content,preview_url:false};
    } else {
      const media=await client.from("meta_whatsapp_media").select("id,media_type,filename").eq("organization_id",org).eq("phone_number_id",connection.phone_number_id).eq("id",String(body.mediaId ?? "")).maybeSingle();
      if(media.error||!media.data||media.data.media_type!==type)throw new Error("Anexe um arquivo deste número antes de enviar.");
      if(content.length>1024)throw new Error("Legenda: até 1.024 caracteres.");
      if(type==='audio'&&content)throw new Error("Áudios não aceitam legenda. Envie o texto em uma mensagem separada.");
      payload[type]={id:media.data.id,...(content&&type!=="audio"?{caption:content}:{}),...(type==="document"?{filename:media.data.filename}:{})};
      content=content || `[${type}: ${media.data.filename}]`;
    }
  }
  // The pilot does not bypass the platform's tracked-link/button delivery policy.
  if (collectOutboundLinks({text:content}).length) throw new Error("Coloque o link em um botão Abrir um link no modelo, para registrar os cliques automaticamente.");
  const storedContent:Record<string,unknown>={...payload,...(survey?{survey}:{}),...(templateRender?{templateRender}:{}),...(typeof body.campaignId==="string"?{campaignId:body.campaignId}:{})};delete storedContent.to;delete storedContent.messaging_product;delete storedContent.recipient_type;
  if (options?.authentication) { storedContent.template = {name:body.templateName,language:{code:body.language}}; storedContent.authentication = true; }
  delete payload.templatePreview;
  // Template/media preparation may take seconds. Honor an opt-out received while
  // preparing this recipient, including recipients already claimed by a campaign.
  for (const alias of identity.phones) {
    const allowed = await client.rpc("meta_whatsapp_contact_allowed", {p_org: org, p_phone: alias});
    if (allowed.error) throw new Error("Não foi possível conferir as preferências do lead.");
    if (allowed.data !== true) throw new Error("Contato pediu para não receber mensagens.");
  }
  // Senders billed through the ConnectyHub credit line reserve the BRL price first; the
  // database decides by the sender's billing mode. Nothing is sent without the reservation.
  await options?.beforeSend?.();
  if(options?.authentication) authenticationCode(options.authentication.code,options.authentication.expiresAt);
  const charge = await reserveOfficialMessageCharge(client,{organizationId:org,phoneNumberId:connection.phone_number_id,requestKey:key,phone:identity.phone,category:expectedMessageCategory(type,templateCategory),campaignId:typeof body.campaignId==="string"?body.campaignId:null});
  const billed = charge.billing === "connectyhub";
  const reserved = await client.from("meta_whatsapp_messages").insert({organization_id:org,phone_number_id:connection.phone_number_id,phone,direction:"outbound",message_type:type,text_content:content,request_key:key,request_hash:hash,status:"sending",content:storedContent,created_by:actorId}).select("id,status").single();
  if (reserved.error) {
    if (billed) await releaseOfficialMessageCharge(client,org,key,"Envio não registrado.");
    throw new Error(reserved.error.code === "23505" ? "Este envio já está em processamento. Atualize o chat." : "Não foi possível registrar o envio.");
  }
  const id = reserved.data.id;
  if(links.length){
    const saved=await client.from("whatsapp_outbound_links").insert(links.map(link=>({...link,organization_id:org,official_message_id:id})));
    if(saved.error){
      await client.from("meta_whatsapp_messages").update({status:"failed",error_code:"link_preparation_failed"}).eq("id",id).eq("organization_id",org);
      if(billed)await releaseOfficialMessageCharge(client,org,key,"Link não preparado; mensagem não enviada.");
      throw new Error("Não foi possível preparar o link. A mensagem não foi enviada.");
    }
  }
  if (billed) {
    try { await linkOfficialMessageCharge(client,org,key,id); }
    catch (error) {
      await releaseOfficialMessageCharge(client,org,key,"Reserva não vinculada.");
      await client.from("meta_whatsapp_messages").update({status:"failed",error_code:"saldo_indisponivel",updated_at:new Date().toISOString()}).eq("id",id).eq("status","sending");
      throw error;
    }
  }
  let providerStarted = false;
  try {
    await options?.beforeSend?.();
    if(options?.authentication) authenticationCode(options.authentication.code,options.authentication.expiresAt);
    providerStarted = true;
    const result = await cloudRequest<{messages:Array<{id:string}>;contacts?:unknown}>(await officialSettings(client),decryptCredentialValue(connection.encrypted_token),`${connection.phone_number_id}/messages`,payload,{},options?.authentication?[options.authentication.code]:[]);
    const messageId = result.messages?.[0]?.id;
    if (!messageId) throw new MetaCloudError("sem_recibo",true);
    const saved = await client.from("meta_whatsapp_messages").update({provider_message_id:messageId,status:"accepted",updated_at:new Date().toISOString()}).eq("id",id).eq("status","sending");
    if (saved.error) throw new MetaCloudError("recibo_não_persistido",true);
    try { await recordRecipientIdentity(client,org,connection.phone_number_id,identity.phone,result.contacts); }
    catch { return {id,status:"accepted",warning:"Meta aceitou o envio; associação do contato pendente. Não reenvie."}; }
    const receipt = await client.rpc("reconcile_meta_whatsapp_receipt",{p_phone:connection.phone_number_id,p_message:messageId});
    // Webhooks may have arrived before the provider id was saved: settle from stored receipts.
    if (billed) await recordOfficialMessagePricing(client,connection.phone_number_id,messageId).catch(()=>null);
    const archive = await client.rpc("archive_meta_whatsapp_message",{p_id:id});
    if (receipt.error || archive.error) return {id,status:"accepted",warning:"Meta aceitou o envio; sincronização do histórico pendente. Não reenvie."};
    return {id,status:"accepted"};
  } catch (error) {
    const status = !providerStarted || (error instanceof MetaCloudError && !error.uncertain) ? "failed" : "uncertain";
    const failure=await client.from("meta_whatsapp_messages").update({status,error_code:error instanceof MetaCloudError ? error.code : "falha_interna",error_details:error instanceof MetaCloudError ? error.diagnostic??null:null,updated_at:new Date().toISOString()}).eq("id",id).eq("status","sending");
    if(failure.error)throw new MetaCloudError('falha_ao_registrar_recusa',true);
    // A definitive refusal was never delivered; an uncertain one keeps its reservation until
    // Meta reports the outcome (or the reservation expires without delivery).
    if (billed && status === "failed") await releaseOfficialMessageCharge(client,org,key,"Meta recusou o envio.");
    if(status === "uncertain" && !(error instanceof MetaCloudError)) throw new MetaCloudError("falha_interna",true);
    throw error;
  }
}

function requiredOtpHashKey() { const key=process.env.CREDENTIAL_ENCRYPTION_KEY; if(!key)throw new Error("Cofre de autenticação indisponível."); return key; }
