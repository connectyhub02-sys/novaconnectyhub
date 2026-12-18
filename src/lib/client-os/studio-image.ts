import "server-only";
import {createHash} from "node:crypto";
import {aiModelDefinition} from "@/lib/ai-api/model-catalog";
import {AiApiError,authorizeAiKey,record,rpc} from "@/lib/ai-api/gateway";
import {loadAiPriceCard,priceAiUnits} from "@/lib/ai-api/operation-pricing";
import {prepareExtendedContent,completeAuthorizedContent} from "@/lib/ai-api/extended-content";
import {assertAiModelAvailable} from "@/lib/ai-api/model-service";
import {getOrganizationBillingAccess} from "@/lib/billing/trial";
import {createServiceClient} from "@/lib/supabase/service";
import {canDesign} from "./team";
import type {Scope} from "./work";

export function studioInput(input:Record<string,unknown>,model:string,tokens:number){
  const prompt=typeof input.prompt==="string"?input.prompt.trim():"";
  if(prompt.length<8||prompt.length>900||!["post","banner","carousel"].includes(String(input.format)))throw new AiApiError("invalid",422,"Informe uma descrição e um formato válidos.");
  const ratio=input.format==="post"?"4:5":input.format==="banner"?"16:9":"1:1";
  const parts:unknown[]=[{text:"Crie uma foto de fundo para uma peça comercial, sem texto ou marcas extras. Reserve espaço para o título. Preserve a aparência do produto de referência, se houver. Pedido: "+prompt}];
  if(input.photo){
    if(typeof input.photo!=="string"||input.photo.length>2800000||!/^\/9j\/[A-Za-z0-9+/]+=*$/.test(input.photo))throw new AiApiError("invalid",422,"Foto de referência inválida.");
    parts.push({inlineData:{mimeType:"image/jpeg",data:input.photo}});
  }
  return {model,contents:[{role:"user",parts}],generationConfig:{responseModalities:["TEXT","IMAGE"],maxOutputTokens:Math.min(2048,tokens),imageConfig:{aspectRatio:ratio}}};
}

export function extractStudioImage(result:Record<string,unknown>){
  const candidate=record(Array.isArray(result.candidates)?result.candidates[0]:null);
  const parts=record(candidate.content).parts;
  const file=(Array.isArray(parts)?parts:[]).map(p=>record(record(p).inlineData))
    .find(f=>["image/png","image/jpeg","image/webp"].includes(String(f.mimeType))&&typeof f.data==="string"&&f.data.length>0);
  const receipt=record(result.connectyhub);
  return {requestId:receipt.request_id,credits:receipt.credits,image:file?{type:file.mimeType,data:file.data}:null};
}
export async function studioImage(scope:Scope,input:Record<string,unknown>){
  if(!scope.canManage)throw Error();
  const db=createServiceClient();
  const access=await getOrganizationBillingAccess({organizationId:scope.org,client:db});
  if(!canDesign(access.planCode,access.state,access.featureOverrides))throw new AiApiError("unavailable",403,"Estúdio indisponível para este contrato.");
  const {data:binding}=await db.from("office_image_keys").select("key_id").eq("organization_id",scope.org).maybeSingle();
  if(!binding)throw new AiApiError("setup",409,"Peça ao administrador para habilitar um modelo de imagem na Central de skills.");
  const {data:key}=await db.from("ai_api_keys").select("id,project_id,status,model_id,ai_projects!inner(organization_id)")
    .eq("id",binding.key_id).eq("ai_projects.organization_id",scope.org).eq("status","active").single();
  const model=key?.model_id&&aiModelDefinition(key.model_id);
  if(!key||!model||model.family!=="image")throw new AiApiError("setup",409,"O modelo de imagem da empresa está indisponível.");
  const auth=await authorizeAiKey(db,key);
  if(auth.project.organization_id!==scope.org||auth.billing.planCode!==access.planCode)throw Error();
  await assertAiModelAvailable(db,model.id,access.planCode);
  const raw=studioInput(input,model.id,auth.project.max_output_tokens);
  await rpc(db,"admit_ai_gateway_request",{p_org:auth.billingOrganizationId});
  const fingerprint=createHash("sha256").update(JSON.stringify([scope.actor,scope.org,key.id,raw])).digest("hex");
  if(input.action==="quote"){
    const prices=await loadAiPriceCard(db,model.id,access.planCode);
    const {units}=await prepareExtendedContent(db,auth,{auth,id:"preview",kind:"generation",model,prices},raw);
    return {fingerprint,model:model.name,reservation:access.planCode==="internal"?0:priceAiUnits(prices,units).credits};
  }
  if(input.action!=="generate"||input.fingerprint!==fingerprint||typeof input.id!=="string"||!/^[a-f0-9-]{36}$/i.test(input.id)||
      typeof input.reservation!=="number"||!Number.isFinite(input.reservation)||input.reservation<0)
    throw new AiApiError("quote_changed",409,"Confira a reserva novamente.");
  const request=new Request("https://studio.invalid/generate",{headers:{"idempotency-key":"studio:"+scope.actor+":"+input.id}});
  return extractStudioImage(await completeAuthorizedContent(request,raw,db,auth,input.reservation));
}
