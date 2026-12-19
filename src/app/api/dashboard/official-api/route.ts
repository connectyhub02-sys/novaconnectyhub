import {isSameOriginRequest} from '@/lib/security/same-origin-request';
import {createHash,randomBytes} from "node:crypto";
import {getCurrentWorkspace} from "@/lib/supabase/profile";
import {createServiceClient} from "@/lib/supabase/service";
import {assertUserFeatureAccess} from "@/lib/billing/access-control";
import {createClientWebhookEndpoint,ensureClientApiClient,GatewayHttpError} from "@/lib/connectyhub-api/gateway";
import {integrationScopes, selectedIntegrationScopes} from "@/lib/connectyhub-api/integration-policy";
import {officialApiScopes} from "@/lib/connectyhub-api/official-policy";
import {publicWebhookUrl} from "@/lib/ai-api/webhook-transport";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function handle(request:Request) {
 try {
  const workspace=await getCurrentWorkspace();
  if(!workspace) throw new GatewayHttpError(401,"login_required","Entre na sua conta.");
  const admin=new URL(request.url).searchParams.get("admin")==="1";
  if(!workspace.profile.isPlatformAdmin || !admin) throw new GatewayHttpError(403,"admin_required","Acesso administrativo obrigatório.");
  if(request.method!=='GET' && !isSameOriginRequest(request)) return Response.json({error:'Origem inválida.'},{status:403});
  const db=createServiceClient(), org=workspace.organization;
  if(!admin) {
   if(!org) throw new GatewayHttpError(409,"company_required","Cadastre sua empresa.");
   if(!["owner","admin"].includes(org.role)) throw new GatewayHttpError(403,"owner_required","Apenas proprietário ou administrador da empresa.");
   await assertUserFeatureAccess({userId:workspace.user.id,organizationId:org.id,featureCode:"connectyhub_api",client:db});
   await ensureClientApiClient({organizationId:org.id,organizationName:org.name,organizationSlug:org.slug,contactEmail:workspace.profile.email,actorId:workspace.user.id,client:db});
  }
  let clientsQuery=db.from("connectyhub_api_clients").select("id,name,organization_id,status").neq("status","archived").order("name");
  if(!admin) clientsQuery=clientsQuery.eq("organization_id",org!.id);
  const clients=await clientsQuery;
  if(clients.error) throw new Error("Projetos indisponíveis.");
  const list=clients.data ?? [], ids=list.map(c=>c.id);
  if(request.method==="GET") {
   if(!ids.length) return Response.json({clients:[],projects:[],connections:[],grants:[],keys:[],operations:[],webhooks:[],deliveries:[],admin});
   // Admin sees every client (one per company, hundreds of them): an id list that long overflows the
   // request URL, so the admin view reads the tables whole; a company still reads only its own rows.
   const orgIds=[...new Set(list.map(c=>c.organization_id))];
   let projectsQ=db.from("connectyhub_official_api_projects").select("*");
   let connectionsQ=db.from("meta_whatsapp_connections").select("organization_id,phone_number_id,display_phone,verified_name,status,webhook_subscribed,billing_mode");
   let grantsQ=db.from("connectyhub_official_api_grants").select("*");
   let keysQ=db.from("connectyhub_api_keys").select("id,client_id,name,key_prefix,status,scopes,created_at").overlaps("scopes",["whatsapp:read",...Object.keys(integrationScopes)]);
   let operationsQ=db.from("connectyhub_official_api_operations").select("id,client_id,phone_number_id,operation,status,created_at");
   let webhooksQ=db.from("connectyhub_webhook_endpoints").select("id,client_id,url,status").contains("events",["whatsapp.*"]);
   let deliveriesQ=db.from("connectyhub_webhook_deliveries").select("id,client_id,event_type,status,attempt_count,created_at").like("event_type","whatsapp.%");
   if(!admin){
    projectsQ=projectsQ.in("client_id",ids);connectionsQ=connectionsQ.in("organization_id",orgIds);grantsQ=grantsQ.in("client_id",ids);keysQ=keysQ.in("client_id",ids);
    operationsQ=operationsQ.in("client_id",ids);webhooksQ=webhooksQ.in("client_id",ids);deliveriesQ=deliveriesQ.in("client_id",ids);
   }
   const results=await Promise.all([projectsQ,connectionsQ.limit(1000),grantsQ,keysQ,operationsQ.order("created_at",{ascending:false}).limit(100),webhooksQ,deliveriesQ.order("created_at",{ascending:false}).limit(100)]);
   const failed=results.find(r=>r.error)?.error;
   if(failed){console.error("official_api_load_failed",{admin,message:failed.message});throw new GatewayHttpError(503,"official_api_unavailable","Não foi possível carregar a API oficial agora. Tente de novo em instantes.");}
   const [projects,connections,grants,keys,operations,webhooks,deliveries]=results.map(r=>r.data);
   return Response.json({clients:list,projects,connections,grants,keys,operations,webhooks,deliveries,admin},{headers:{"Cache-Control":"private, no-store"}});
  }
  const expected=new URL(process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "https://www.connectyhub.com.br").origin;
  if(request.headers.get("origin")!==expected && !(process.env.NODE_ENV==="development" && request.headers.get("origin")===new URL(request.url).origin)) throw new GatewayHttpError(403,"invalid_origin","Origem inválida.");
  const raw=await request.text();if(raw.length>4096) throw new Error("Solicitação muito grande.");
  const body=JSON.parse(raw) as Record<string,unknown>;
  const target=list.find(c=>c.id===body.client_id);
  if(!target) throw new GatewayHttpError(404,"project_not_found","Projeto não encontrado.");
  if(body.action==="initialize") {
   const result=await db.from("connectyhub_official_api_projects").upsert({client_id:target.id},{onConflict:"client_id",ignoreDuplicates:true});if(result.error) throw new Error("Não foi possível iniciar o projeto.");
  } else if(body.action==="configure") {
   if(!admin) throw new GatewayHttpError(403,"admin_required","Limites e liberação são controlados pela administração.");
   if(typeof body.enabled!=="boolean" || !Number.isInteger(body.monthly_limit) || Number(body.monthly_limit)<0 || Number(body.monthly_limit)>10000000 || !Number.isInteger(body.per_minute) || Number(body.per_minute)<1 || Number(body.per_minute)>1000) throw new Error("Limites inválidos.");
   const saved=await db.from("connectyhub_official_api_projects").upsert({client_id:target.id,enabled:body.enabled,monthly_limit:body.monthly_limit,per_minute:body.per_minute,updated_at:new Date().toISOString()});if(saved.error) throw new Error("Configuração não salva.");
  } else if(body.action==="grant" || body.action==="revoke_grant") {
   const connection=await db.from("meta_whatsapp_connections").select("phone_number_id").eq("organization_id",target.organization_id).eq("phone_number_id",String(body.connection_id)).maybeSingle();
   if(connection.error || !connection.data) throw new Error("Número não pertence à empresa.");
   const result=body.action==="grant"?await db.from("connectyhub_official_api_grants").upsert({client_id:target.id,phone_number_id:connection.data.phone_number_id}):await db.from("connectyhub_official_api_grants").delete().eq("client_id",target.id).eq("phone_number_id",connection.data.phone_number_id);
   if(result.error) throw new Error("Vínculo não salvo.");
  } else if(body.action==="create_key") {
   const config=await db.from("connectyhub_official_api_projects").select("enabled").eq("client_id",target.id).maybeSingle();
   if(config.error || !config.data?.enabled || target.status!=="active") throw new Error("Projeto pausado ou não habilitado.");
   let scopes: string[];
   try {
     scopes = body.integration_scopes !== undefined
       ? selectedIntegrationScopes(body.integration_scopes, body.read_only === true)
       : body.read_only === true ? ["whatsapp:read"] : [...officialApiScopes];
   } catch { throw new GatewayHttpError(400,"invalid_scopes","Permissões inválidas para esta chave."); }
   const secret=`ch_live_${randomBytes(32).toString("hex")}`;
   const result=await db.from("connectyhub_api_keys").insert({client_id:target.id,organization_id:target.organization_id,name:String(body.name||"API oficial").slice(0,80),key_prefix:secret.slice(0,14),key_hash:createHash("sha256").update(secret).digest("hex"),scopes,created_by:workspace.user.id,metadata:{product:"whatsapp_official",managed_company:target.organization_id}});
   if(result.error) throw new Error("Chave não criada.");
   const audit=await db.from("maintenance_audit_logs").insert({
     actor_id:workspace.user.id,event_type:"official_api.create_key",target_table:"connectyhub_api_clients",
     target_id:target.id,metadata:{scopes,organization_id:target.organization_id},
   });
   return Response.json({ok:true,secret,...(audit.error?{warning:"Chave criada com auditoria pendente."}:{})},
     {headers:{"Cache-Control":"private, no-store"}});
  } else if(body.action==="revoke_key") {
   const result=await db.from("connectyhub_api_keys").update({status:"revoked",revoked_at:new Date().toISOString()}).eq("client_id",target.id).eq("id",String(body.key_id)).overlaps("scopes",["whatsapp:read",...Object.keys(integrationScopes)]);if(result.error) throw new Error("Chave não revogada.");
  } else if(body.action==="create_webhook") {
   publicWebhookUrl(body.url);
   const result=await createClientWebhookEndpoint({organizationId:target.organization_id,clientId:target.id,url:String(body.url),events:["whatsapp.*"],actorId:workspace.user.id,client:db});
   return Response.json({ok:true,secret:result.secret});
  } else throw new Error("Ação inválida.");
  const audit=await db.from("maintenance_audit_logs").insert({actor_id:workspace.user.id,event_type:`official_api.${body.action}`,target_table:"connectyhub_api_clients",target_id:target.id,metadata:{connection_id:body.connection_id ?? null}});
  if(audit.error) return Response.json({ok:true,warning:"Alteração salva; registro de auditoria pendente."});
  return Response.json({ok:true});
 } catch(error) {return Response.json({error:error instanceof GatewayHttpError?error.message:"Não foi possível concluir. Confira os campos e a configuração do servidor."},{status:error instanceof GatewayHttpError?error.status:400});}
}
export {handle as GET,handle as POST};
