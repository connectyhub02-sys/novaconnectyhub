import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
import {deliverAiWebhook} from "@/lib/ai-api/webhook-transport";
import {decryptCredentialValue} from "@/lib/security/credentials-crypto";
import {assertOrganizationFeatureAccess} from "@/lib/billing/access-control";

/** Uses shared delivery history and pinned HTTPS. Outbound receipts never contain OTPs. */
export async function deliverOfficialApiWebhook(db:SupabaseClient,id:string) {
 const loaded=await db.from("connectyhub_webhook_deliveries").select("*").eq("id",id).like("event_type","whatsapp.%").maybeSingle();
 if(loaded.error || !loaded.data) throw new Error("Recibo oficial indisponível.");
 const row=loaded.data;
 if(row.status==="delivered" || row.attempt_count>=6) return {skipped:true};
 const claimed=await db.from("connectyhub_webhook_deliveries").update({attempt_count:row.attempt_count+1,official_next_attempt_at:new Date(Date.now()+Math.min(60,2**row.attempt_count)*60_000).toISOString()}).eq("id",id).eq("attempt_count",row.attempt_count).lte("official_next_attempt_at",new Date().toISOString()).select("id").maybeSingle();
 if(claimed.error || !claimed.data)return {skipped:true};
 try {
  await assertOrganizationFeatureAccess({organizationId:row.organization_id,featureCode:"connectyhub_api",client:db});
  const [endpoint,project,apiClient,op]=await Promise.all([
   db.from("connectyhub_webhook_endpoints").select("url,status,secret_encrypted").eq("id",row.endpoint_id).eq("client_id",row.client_id).eq("organization_id",row.organization_id).maybeSingle(),
   db.from("connectyhub_official_api_projects").select("enabled").eq("client_id",row.client_id).maybeSingle(),
   db.from("connectyhub_api_clients").select("status").eq("id",row.client_id).eq("organization_id",row.organization_id).maybeSingle(),
   db.from("connectyhub_official_api_operations").select("api_key_id,phone_number_id").eq("id",row.payload.data?.id).eq("client_id",row.client_id).maybeSingle(),
  ]);
  const inbound=row.event_type === "whatsapp.message.received";
  if([endpoint,project,apiClient,op].some(r=>r.error) || endpoint.data?.status!=="active" || !endpoint.data.secret_encrypted || !project.data?.enabled || apiClient.data?.status!=="active" || (!inbound && !op.data)) throw new Error("Acesso indisponível.");
  const sender=inbound?String(row.payload.data.connection_id):op.data!.phone_number_id;
  let keyQuery=db.from("connectyhub_api_keys").select("status,expires_at").eq("client_id",row.client_id).eq("status","active");
  keyQuery=inbound?keyQuery.contains("scopes",["whatsapp:read"]).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`):keyQuery.eq("id",op.data!.api_key_id);
  const [key,grant,connection]=await Promise.all([
   keyQuery.limit(1).maybeSingle(),
   db.from("connectyhub_official_api_grants").select("client_id").eq("client_id",row.client_id).eq("phone_number_id",sender).maybeSingle(),
   db.from("meta_whatsapp_connections").select("status").eq("phone_number_id",sender).eq("organization_id",row.organization_id).maybeSingle(),
  ]);
  if(key.error||grant.error||connection.error||connection.data?.status!=="connected"||!grant.data||key.data?.status!=="active"||(key.data.expires_at&&Date.parse(key.data.expires_at)<=Date.now()))throw new Error("Acesso revogado.");
  const status=await deliverAiWebhook(endpoint.data.url,decryptCredentialValue(endpoint.data.secret_encrypted),String(row.payload.event_id),row.payload);
  const ok=status>=200&&status<300;
  const saved=await db.from("connectyhub_webhook_deliveries").update({status:ok?"delivered":"failed",status_code:status,error_message:ok?null:"Destino recusou o recibo.",delivered_at:ok?new Date().toISOString():null}).eq("id",id);
  if(saved.error)throw new Error("Recibo não registrado.");
  return {ok,status};
 }catch{
  await db.from("connectyhub_webhook_deliveries").update({status:"failed",error_message:"Confira o acesso do projeto e o destino HTTPS do webhook."}).eq("id",id);
  return {ok:false};
 }
}
export async function sweepOfficialApiWebhooks(db:SupabaseClient) {
 const rows=await db.from("connectyhub_webhook_deliveries").select("id").like("event_type","whatsapp.%").in("status",["queued","failed"]).lt("attempt_count",6).lte("official_next_attempt_at",new Date().toISOString()).order("created_at").limit(20);
 if(rows.error)throw new Error("Fila oficial indisponível.");
 const results=[];
 for(const row of rows.data??[]) results.push(await deliverOfficialApiWebhook(db,row.id));
 return {processed:results.length,delivered:results.filter(r=>"ok" in r&&r.ok).length};
}
