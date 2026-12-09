import "server-only";
import {createHash} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {OfficialTemplate} from "./whatsapp-workspace-policy";

export class TemplateLookupError extends Error {
  uncertain = false;
  constructor(public code: string, public retryAt?: string) {
    super(code === "80008" ? "A Meta limitou temporariamente as consultas desta conta. Aguarde antes de retomar. Os contatos pendentes foram preservados." : "A consulta dos modelos está sendo atualizada. Aguarde alguns instantes e revise a retomada.");
  }
}

export async function cachedOfficialTemplates(client:SupabaseClient, connection:{organization_id:string;waba_id:string;encrypted_token:string}, fetchTemplates:()=>Promise<OfficialTemplate[]>) {
  const args={p_org:connection.organization_id,p_waba:connection.waba_id,p_credential:createHash("sha256").update(connection.encrypted_token).digest("hex")};
  let claim=await client.rpc("claim_meta_template_cache",args);
  for(let attempt=0;!claim.error&&claim.data?.state==="busy"&&attempt<20;attempt++){
    await new Promise(resolve=>setTimeout(resolve,250));
    claim=await client.rpc("claim_meta_template_cache",args);
  }
  if(claim.error||!claim.data)throw new Error("Não foi possível consultar os modelos salvos. Tente novamente.");
  if(claim.data.state === "fresh")return claim.data.templates as OfficialTemplate[];
  if(claim.data.state === "blocked")throw new TemplateLookupError("80008",claim.data.retryAt);
  // Another process owns the refresh. Do not multiply provider calls or use expired approvals.
  if(claim.data.state !== "refresh")throw new TemplateLookupError("template_refresh_pending");
  let templates:OfficialTemplate[];
  try { templates=await fetchTemplates(); }
  catch(error){
    const rate=!!error&&typeof error==="object"&&"code" in error&&String(error.code)==="80008";
    const seconds=rate?Math.max(60,Math.min(86400,Number((error as {retryAfterSeconds?:number}).retryAfterSeconds)||300)):0;
    const saved=await client.rpc("finish_meta_template_cache",{...args,p_lease:claim.data.lease,p_templates:null,p_cooldown:seconds});
    if(saved.error)throw new Error("Não foi possível registrar a espera da consulta Meta. Aguarde antes de retomar.");
    if(rate)throw new TemplateLookupError("80008",new Date(Date.now()+seconds*1000).toISOString());
    throw error;
  }
  const saved=await client.rpc("finish_meta_template_cache",{...args,p_lease:claim.data.lease,p_templates:templates,p_cooldown:0});
  if(saved.error||saved.data!==true)throw new TemplateLookupError("template_refresh_pending");
  return templates;
}

export async function invalidateOfficialTemplates(client:SupabaseClient,waba:string,org?:string){
  let query=client.from("meta_whatsapp_template_cache").update({expires_at:null,lease_id:null,lease_until:null}).eq("waba_id",waba);
  if(org)query=query.eq("organization_id",org);
  const result=await query;
  if(result.error)throw new Error("Não foi possível atualizar o cache dos modelos.");
}
