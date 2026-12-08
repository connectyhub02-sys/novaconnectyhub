import "server-only";
import {limitedOfficialBody} from "./official-request";
import {createHmac} from "node:crypto";
import {authenticateGatewayRequest, GatewayHttpError, recordUsageEvent, type GatewayAuthContext, type GatewayScope} from "./gateway";
import {canonicalOfficialJson, officialApiBody, officialIdempotency} from "./official-policy";
import {createOfficialTemplate, listOfficialTemplates, MetaCloudError, officialConnection, sendOfficialMessage} from "@/lib/meta/whatsapp-cloud";
import {authenticationCode} from "@/lib/meta/authentication-policy";
import {officialPhone} from "@/lib/meta/whatsapp-policy";
import {assertOfficialPaymentReady} from "@/lib/meta/whatsapp-payment";

export async function officialApiProject(auth: GatewayAuthContext) {
  if(auth.apiKey.organization_id !== auth.apiClient.organization_id) throw new GatewayHttpError(403,"asset_access_denied","Chave de outra empresa.");
  const config=await auth.client.from("connectyhub_official_api_projects").select("enabled,monthly_limit,per_minute").eq("client_id",auth.apiClient.id).maybeSingle();
  if(config.error) throw new GatewayHttpError(503,"official_api_unavailable","API oficial ainda não configurada.");
  if(!config.data?.enabled) throw new GatewayHttpError(403,"official_api_disabled","API oficial pausada ou não habilitada neste projeto.");
  return config.data;
}
export async function officialApiConnection(auth: GatewayAuthContext, sender: unknown) {
  if(typeof sender!=="string" || !/^\d{5,30}$/.test(sender)) throw new GatewayHttpError(400,"invalid_connection","Informe connection_id.");
  await officialApiProject(auth);
  const grant=await auth.client.from("connectyhub_official_api_grants").select("phone_number_id").eq("client_id",auth.apiClient.id).eq("phone_number_id",sender).maybeSingle();
  if(grant.error || !grant.data) throw new GatewayHttpError(403,"asset_access_denied","Número não autorizado para este projeto.");
  const connection=await officialConnection(auth.client,auth.apiClient.organization_id,sender);
  if(!connection || !connection.webhook_subscribed || !["whatsapp_business_management","whatsapp_business_messaging"].every(p=>connection.permissions.includes(p))) throw new GatewayHttpError(409,"connection_not_ready","Conclua a conexão no painel Chat Meta.");
  return connection;
}
export async function officialApiActor(auth:GatewayAuthContext) {
  const result=await auth.client.from("organizations").select("owner_id").eq("id",auth.apiClient.organization_id).single();
  if(result.error || !result.data?.owner_id) throw new GatewayHttpError(409,"owner_required","Empresa sem proprietário válido.");
  return String(result.data.owner_id);
}

async function query(auth:GatewayAuthContext, path:string, url:URL) {
  const config=await officialApiProject(auth);
  if(path==="connections") {
    const grants=await auth.client.from("connectyhub_official_api_grants").select("phone_number_id").eq("client_id",auth.apiClient.id);
    if(grants.error) throw new Error("Falha ao consultar números.");
    if(!grants.data?.length) return {data:[]};
    const rows=await auth.client.from("meta_whatsapp_connections").select("phone_number_id,display_phone,verified_name,status,webhook_subscribed,billing_mode").eq("organization_id",auth.apiClient.organization_id).in("phone_number_id",grants.data.map(g=>g.phone_number_id));
    if(rows.error) throw new Error("Falha ao consultar conexões.");
    return {data:rows.data?.map(row=>({...row,id:row.phone_number_id})),limits:config};
  }
  if(path==="templates") return {data:await listOfficialTemplates(auth.client,await officialApiConnection(auth,url.searchParams.get("connection_id")))};
  if(path==="usage") {
    const result=await auth.client.from("connectyhub_official_api_operations").select("id,operation,status,phone_number_id,created_at",{count:"exact"}).eq("client_id",auth.apiClient.id).order("created_at",{ascending:false}).limit(100);
    if(result.error) throw new Error("Falha ao consultar uso.");
    return {data:result.data,total:result.count,limits:config};
  }
  if(/^messages\/[0-9a-f-]{36}$/i.test(path)) {
    const op=await auth.client.from("connectyhub_official_api_operations").select("id,phone_number_id,status,result,created_at").eq("client_id",auth.apiClient.id).eq("id",path.split("/")[1]).in("operation",["messages","authentication/messages"]).maybeSingle();
    if(op.error || !op.data) throw new GatewayHttpError(404,"message_not_found","Envio não encontrado neste projeto.");
    await officialApiConnection(auth,op.data.phone_number_id);
    const message=await auth.client.from("meta_whatsapp_messages").select("status,error_code,updated_at").eq("organization_id",auth.apiClient.organization_id).eq("request_key",op.data.id).maybeSingle();
    if(message.error) throw new Error("Falha ao consultar entrega.");
    return {id:op.data.id,connection_id:op.data.phone_number_id,status:message.data?.status ?? op.data.status,created_at:op.data.created_at,error_code:message.data?.error_code ?? null};
  }
  throw new GatewayHttpError(404,"not_found","Recurso não encontrado.");
}

export async function officialApiRequest(request:Request, path:string) {
  const scope:GatewayScope=request.method==="GET"?"whatsapp:read":path==="authentication/messages"?"whatsapp:authentication:send":path==="templates"?"whatsapp:templates:write":"whatsapp:messages:send";
  const auth=await authenticateGatewayRequest(request,[scope]);
  if(request.method==="GET") return query(auth,path,new URL(request.url));
  if(!["messages","authentication/messages","templates"].includes(path)) throw new GatewayHttpError(404,"not_found","Recurso não encontrado.");
  const raw=new TextDecoder().decode(await limitedOfficialBody(request,64_000));
  if(Buffer.byteLength(raw)>64_000) throw new GatewayHttpError(413,"payload_too_large","Corpo acima de 64 KB.");
  let body:Record<string,unknown>;
  try {body=officialApiBody(JSON.parse(raw));} catch {throw new GatewayHttpError(400,"invalid_body","Informe JSON válido com connection_id.");}
  const connection=await officialApiConnection(auth,body.connection_id);
  const key=officialIdempotency(request.headers.get("idempotency-key"));
  const secret=process.env.CREDENTIAL_ENCRYPTION_KEY;
  if(!secret) throw new GatewayHttpError(503,"vault_unavailable","Cofre indisponível.");
  const hash=createHmac("sha256",secret).update(canonicalOfficialJson(body)).digest("hex");
  const recipientHash=path==="authentication/messages"?createHmac("sha256",secret).update(officialPhone(body.to)).digest("hex"):null;
  const claimed=await auth.client.rpc("claim_official_api_operation",{p_client:auth.apiClient.id,p_key:auth.apiKey.id,p_org:auth.apiClient.organization_id,p_phone:connection.phone_number_id,p_operation:path,p_idempotency:key,p_hash:hash,p_recipient_hash:recipientHash});
  if(claimed.error) {
    const code=["idempotency_conflict","rate_limited","monthly_limit","official_api_disabled","official_api_access_denied"].find(c=>claimed.error!.message.includes(c)) ?? "operation_unavailable";
    throw new GatewayHttpError(code==="idempotency_conflict"?409:["monthly_limit","rate_limited"].includes(code)?429:403,code,"Operação recusada. Confira limite, permissões e chave de idempotência.");
  }
  const op=claimed.data as {id:string;replay:boolean;status:string;result:Record<string,unknown>|null};
  if(op.replay) return op.result ?? {id:op.id,status:op.status,warning:"Operação já registrada. Consulte o estado; não gere outra chave para repetir o envio."};
  try {
    const beforeSend=async()=>{const fresh=await authenticateGatewayRequest(request,[scope]);await officialApiConnection(fresh,connection.phone_number_id);};
    const actor=await officialApiActor(auth);
    let result:Record<string,unknown>;
    if(path==="templates") { await beforeSend(); result={id:op.id,template:await createOfficialTemplate(auth.client,connection,{...body,requestKey:op.id},actor),status:"submitted"}; }
    else {
      const otp=path==="authentication/messages";
      if(otp && Object.keys(body).some(k=>!["connection_id","to","template_name","language","code","code_expires_at","consent","consent_note"].includes(k))) throw new GatewayHttpError(400,"invalid_authentication_fields","Autenticação aceita somente código, modelo, idioma, destinatário, validade e consentimento.");
      const authentication=otp?authenticationCode(body.code,body.code_expires_at):undefined;
      if(otp || body.type==="template") await assertOfficialPaymentReady(auth.client,connection);
      const sent=await sendOfficialMessage(auth.client,connection,actor,{phone:body.to,type:otp?"template":body.type,text:body.text,templateName:body.template_name,language:body.language,parameters:body.parameters,buttons:body.buttons,list:body.list,mediaId:body.media_id,consent:body.consent,consentNote:body.consent_note,requestKey:op.id},{authentication,beforeSend});
      result={id:op.id,status:sent.status,channel:"whatsapp_official",...(otp?{authentication_mode:"delivery_only"}:{})};
    }
    const saved=await auth.client.from("connectyhub_official_api_operations").update({status:String(result.status),result}).eq("id",op.id);
    if(saved.error) return {id:op.id,status:"uncertain",warning:"Consulte o estado antes de qualquer nova tentativa."};
    // The durable operation already accounts for quota. A secondary usage-log failure
    // must never turn an accepted provider delivery into a failed send.
    await recordUsageEvent(auth,{method:"POST",endpoint:`/api/v1/whatsapp/${path}`,statusCode:200,requestId:op.id,provider:"meta",unitType:path==="templates"?"template":"message",metadata:{channel:"whatsapp_official"}}).catch(()=>undefined);
    return result;
  } catch(error) {
    const uncertain=error instanceof MetaCloudError ? error.uncertain : path==="templates" && !(error instanceof GatewayHttpError);
    const result={id:op.id,status:uncertain?"uncertain":"failed",error:{code:error instanceof GatewayHttpError?error.code:"official_operation_failed",message:"Não foi possível confirmar a operação. Consulte o envio e a conexão no painel antes de tentar novamente."}};
    await auth.client.from("connectyhub_official_api_operations").update({status:result.status,result}).eq("id",op.id);
    return result;
  }
}
