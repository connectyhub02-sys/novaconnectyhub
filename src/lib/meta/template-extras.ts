import "server-only";
import {createHash,randomUUID} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import {cloudRequest,officialSettings,type OfficialConnection} from "./whatsapp-cloud";
import {decryptCredentialValue} from "@/lib/security/credentials-crypto";
import {getAppBaseUrl} from "@/lib/sales-catalog/mercado-pago";
import {whatsappTrackingOrigin} from "@/lib/whatsapp/tracking-origin";
import {templateInput} from "./whatsapp-policy";
import {assetIdPattern,mediaTemplatePayload,parseMediaTemplate,templateDefinition} from "./template-media-policy";
import {TemplateSubmissionError} from "./template-media";
import {surveyDraft,surveyFlow,type SurveyDraft} from "./interaction-policy";
import type {OfficialTemplate,TemplateComponent} from "./whatsapp-workspace-policy";

const table="meta_whatsapp_template_extras";
export const officialLinkOrigin=(org:string)=>whatsappTrackingOrigin(org,getAppBaseUrl());
type Binding={id:string;template_id:string|null;name:string;language:string;state:string;request_key:string;request_hash:string;definition:string;provider_definition:string|null;actions:Record<string,string>;survey:SurveyDraft|null};
const scope=(c:SupabaseClient,connection:OfficialConnection)=>c.from(table).select("*").eq("organization_id",connection.organization_id).eq("waba_id",connection.waba_id);
// Meta replaces inline Flow JSON with its generated flow_id. Other components must match exactly.
function definition(parts:TemplateComponent[]) {return templateDefinition(parts.map(c=>({...c,buttons:c.buttons?.map(b=>b.type==="FLOW"?{type:b.type,text:b.text}:b)})));}
export async function createInteractiveTemplate(client:SupabaseClient,connection:OfficialConnection,actor:string,body:Record<string,unknown>) {
 const survey=body.format==="survey"?surveyDraft(body.survey):null;
 const input={...body,...(survey?{format:"text",buttons:[],actions:[]}: {})};
 const base=templateInput(input),key=String(body.requestKey||"");
 if(!assetIdPattern.test(key))throw new Error("Reabra o editor para iniciar esta criação.");
 const hash=createHash("sha256").update(JSON.stringify(body)).digest("hex");
 const prior=await scope(client,connection).eq("name",base.name).eq("language",base.language).maybeSingle<Binding>();
 if(prior.error)throw new Error("Não foi possível conferir a criação anterior.");
 if(prior.data){
  if(prior.data.request_key!==key||prior.data.request_hash!==hash)throw new Error("Já existe uma criação com esse nome. Use outro nome.");
  if(prior.data.template_id)return cloudRequest<{id:string;status:string}>(await officialSettings(client),decryptCredentialValue(connection.encrypted_token),prior.data.template_id,undefined,{fields:"id,status"});
  throw new TemplateSubmissionError("Criação já registrada. Confira Meus modelos antes de criar novamente.",true);
 }
 const config=await officialSettings(client),token=decryptCredentialValue(connection.encrypted_token);
 const found=await cloudRequest<{data:OfficialTemplate[]}>(config,token,`${connection.waba_id}/message_templates`,undefined,{name:base.name,fields:"id,name,language",limit:"100"});
 if(found.data?.some(t=>t.name===base.name&&t.language===base.language))throw new Error("Esse nome já existe na Meta. Escolha outro nome.");
 const id=randomUUID(),targets:Record<string,string>={},samples:Array<{id:string;target_url:string;label:string}>=[];
 function transform(payload:{name:string;language:string;category:string;components:TemplateComponent[]}) {
  function parts(components:TemplateComponent[],prefix=""):TemplateComponent[]{return components.map(c=>({...c,...(c.cards?{cards:c.cards.map((card,i)=>({components:parts(card.components,`cartao_${i+1}:`)}))}:{}),...(c.buttons?{buttons:c.buttons.map((b,i)=>{
   if(b.type!=="URL")return b;
   const k=`${prefix}${i}`;targets[k]=b.url!;
   let sample=samples.find(s=>s.label===k);
   if(!sample){sample={id:randomUUID(),target_url:b.url!,label:k};samples.push(sample);}
   return {...b,url:`${officialLinkOrigin(connection.organization_id)}/w/{{1}}`,example:[sample.id]};
  })}: {})}));}
  const components=parts(payload.components);
  if(survey)components.push({type:"BUTTONS",buttons:[{type:"FLOW",text:survey.button,flow_json:JSON.stringify(surveyFlow(survey)),flow_action:"navigate",navigate_screen:"SURVEY"}]});
  return {...payload,components};
 }
 const media=body.format==="image"||body.format==="carousel";
 const draft=media?parseMediaTemplate(input):null;
 const prepared=transform(draft?mediaTemplatePayload(draft,Object.fromEntries(draft.assetIds.map(id=>[id,"4:definition_only"]))):base);
 const inserted=await client.from(table).insert({id,organization_id:connection.organization_id,waba_id:connection.waba_id,name:base.name,language:base.language,request_key:key,request_hash:hash,state:"preparing",actions:targets,survey,definition:definition(prepared.components)});
 if(inserted.error)throw new Error("Não foi possível reservar a criação. Confira Meus modelos.");
 let posted=false;
 try {
  if(samples.length){const saved=await client.from("whatsapp_outbound_links").insert(samples.map(s=>({...s,organization_id:connection.organization_id,template_extra_id:id})));if(saved.error)throw new Error("Não foi possível preparar os links para aprovação.");}
  posted=true;
  const result=media?await(await import("./template-media")).createMediaTemplate(client,connection,actor,input,transform):await cloudRequest<{id:string;status:string}>(config,token,`${connection.waba_id}/message_templates`,prepared);
  if(!/^\d+$/.test(String(result.id)))throw new Error("A resposta da Meta precisa ser conferida.");
  const saved=await client.from(table).update({template_id:String(result.id),state:"submitted"}).eq("id",id).eq("organization_id",connection.organization_id);
  return {...result,auditPending:!!saved.error};
 }catch(error){
  const uncertain=posted&&(!(error instanceof Error)||!("uncertain" in error)||error.uncertain!==false);
  await client.from(table).update({state:uncertain?"uncertain":"failed"}).eq("id",id).eq("organization_id",connection.organization_id);
  throw new TemplateSubmissionError(error instanceof Error?error.message:"Falha na criação do modelo.",uncertain);
 }
}
export async function attachTemplateExtras(client:SupabaseClient,connection:OfficialConnection,templates:OfficialTemplate[]) {
 return Promise.all(templates.map(async t=>{
  const buttons=t.components.flatMap(c=>[...(c.buttons||[]),...(c.cards||[]).flatMap(card=>card.components.flatMap(p=>p.buttons||[]))]);
  if(!buttons.some(b=>b.type==="URL"||b.type==="FLOW"))return t;
  const row=await scope(client,connection).eq("name",t.name).eq("language",t.language).maybeSingle<Binding>();
  const b=row.data;
  if(row.error||!b||b.state==="failed"||(b.template_id&&b.template_id!==t.id)||b.definition!==definition(t.components)||(b.provider_definition&&b.provider_definition!==templateDefinition(t.components)))return {...t,interactionError:"Links ou pesquisa sem vínculo com esta versão. Crie o modelo pelo estúdio."};
  if(!b.provider_definition){const sealed=await client.from(table).update({provider_definition:templateDefinition(t.components)}).eq("id",b.id).eq("organization_id",connection.organization_id).is("provider_definition",null).select("id").maybeSingle();if(sealed.error||!sealed.data)return {...t,interactionError:"O vínculo do modelo está sendo atualizado. Atualize a biblioteca."};}
  if(!b.template_id){const saved=await client.from(table).update({template_id:t.id,state:"submitted"}).eq("id",b.id).eq("organization_id",connection.organization_id).is("template_id",null);if(saved.error)return {...t,interactionError:"Não foi possível confirmar o vínculo do modelo."};}
  return {...t,actionTargets:b.actions,...(b.survey?{survey:b.survey}:{})};
 }));
}
