import {variableCount} from "./whatsapp-workspace-policy";
export type CampaignParameter = string | {source:"recipient_name";fallback:string};
export function isRecipientName(value:unknown):value is Extract<CampaignParameter,object>{
 return !!value&&typeof value==="object"&&!Array.isArray(value)&&"source" in value&&value.source==="recipient_name";
}
/** Explicit bindings are stored in the existing campaign JSON, never as a magic text token. */
export function normalizeCampaignParameters(value:unknown):CampaignParameter[]{
 if(!Array.isArray(value))return [];
 return value.map((entry,index)=>{
  if(typeof entry==="string")return entry;
  if(!isRecipientName(entry)||typeof entry.fallback!=="string"||entry.fallback.length>120||/[\r\n\x00-\x1f]/.test(entry.fallback)||Object.keys(entry).some(k=>!["source","fallback"].includes(k)))throw new Error(`Personalização inválida no campo ${index+1}.`);
  return {source:"recipient_name",fallback:entry.fallback.trim()};
 });
}
export function resolveCampaignParameters(value:unknown,name:unknown):string[]{
 const parameters=normalizeCampaignParameters(value);
 return parameters.map((entry,index)=>{
  if(typeof entry==="string")return entry;
  const recipient=typeof name==="string"?name.trim():"";
  if(recipient.length>120||/[\r\n\x00-\x1f]/.test(recipient))throw new Error("Nome do destinatário inválido.");
  const text=recipient||entry.fallback;
  if(!text)throw new Error(`Falta o nome do destinatário para o campo ${index+1}. Complete a lista ou defina um texto para contatos sem nome.`);
  return text;
 });
}
export function defaultCampaignParameters(text:string):CampaignParameter[]{
 const greeting=/^\s*[*_]*(?:ol[áa]|oi|bom dia|boa tarde|boa noite|prezad[oa])[*_]*[\s,!]*[*_]*\{\{1\}\}/i.test(text);
 return Array.from({length:variableCount(text)},(_,i)=>i===0&&greeting?{source:"recipient_name",fallback:""}:"");
}
export function campaignPreviewParameters(parameters:CampaignParameter[],name?:string):string[]{
 return parameters.map(p=>typeof p==="string"?p:(name?.trim()||p.fallback||"[nome do contato]"));
}
