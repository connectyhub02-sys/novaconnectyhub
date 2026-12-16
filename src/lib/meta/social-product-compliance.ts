import type { SupabaseClient } from "@supabase/supabase-js";
import {
  findViolatedItemComplianceRule, normalizeComplianceSearch, readCurrentProductComplianceRules,
  type ProductComplianceRule,
} from "@/lib/compliance/product-compliance";

type Row = Record<string,unknown>;
type Product = {id?:string;title?:string;content?:string;metadata?:Row|null};
const note = (v:unknown)=>typeof v==="string"?v:"";

function matchProduct(product:Product,rules:ProductComplianceRule[]){
  const fields=[product.title,product.metadata?.title,product.metadata?.category,
    note(product.metadata?.description)||product.content];
  for(const field of fields){
    const match=findViolatedItemComplianceRule(note(field),rules);
    if(match)return match;
  }
  return null;
}

export async function currentSocialRules(client:SupabaseClient) {
  const rules=await readCurrentProductComplianceRules(client);
  if (!rules) throw Error("Não foi possível verificar as regras de produtos.");
  return rules.filter(rule=>rule.is_enabled && rule.action!=="warn");
}

export function socialProductPolicy(rules:ProductComplianceRule[], catalog:Product[]) {
  const total=rules.filter(r=>r.action==="block_all");
  const blocked=new Map<string,ProductComplianceRule>();
  const aliases=new Map<string,ProductComplianceRule>();
  for(const product of total.length ? catalog : []) {
    const rule=matchProduct(product,total);
    if (!rule) continue;
    if(product.id)blocked.set(product.id,rule);
    for(const name of [product.title,note(product.metadata?.title)]){
      const alias=normalizeComplianceSearch(name);
      if(alias)aliases.set(alias,rule);
    }
  }
  return {
    allowed:(product:Product)=>!product.id || !blocked.has(product.id),
    match(text:string,ids:unknown[]=[]){
      if(!total.length)return null;
      for(const id of ids){
        const match=blocked.get(note(id));
        if(match)return match;
      }
      const direct=findViolatedItemComplianceRule(text,total);
      if(direct)return direct;
      const normalized=" "+normalizeComplianceSearch(text)+" ";
      for(const [name,rule] of aliases)if(normalized.includes(" "+name+" "))return rule;
      return null;
    },
  };
}

export function refusalText(rule:ProductComplianceRule){
  const message=rule.blocked_message.trim();
  return message && message.length<=1500 && !/https?:\/\//i.test(message)
    ? message : "Não posso oferecer esse produto por aqui.";
}

// Recheck queued responses before sending, including photos and quotes prepared before a rule changed.
export async function assertSocialProductsAllowed(client:SupabaseClient,org:string,meta:Row,text:string){
  if(meta.private_receipt)return;
  const rules=await currentSocialRules(client);
  if(!rules.length)return;
  const refusal=rules.find(r=>r.id===meta.social_refusal_rule && r.action==="block_all");
  const lines=(meta.private_quote as Row|undefined)?.lines;
  const ids=[...new Set([meta.social_photo_product,
    ...(Array.isArray(meta.social_product_ids)?meta.social_product_ids:[]),
    ...(Array.isArray(lines)?lines.map(line=>line?.productId):[]),
  ].filter((id):id is string=>typeof id==="string" && !!id))];
  if(refusal && text===refusalText(refusal) && !ids.length && !meta.social_store_url)return;
  const applicable=rules.filter(r=>r.action==="block_all" || meta.private_quote || meta.private_order);
  if(!applicable.length)return;
  if(findViolatedItemComplianceRule(text,applicable))throw Error("Resposta bloqueada pelas regras de produtos.");
  if(!ids.length)return;
  const result=await client.from("intelligence_memory").select("id,title,content,metadata")
    .eq("organization_id",org).eq("scope","organization").eq("memory_type","sales_catalog_item").in("id",ids);
  if(result.error || result.data.length!==ids.length)throw Error("Não foi possível conferir os produtos da resposta.");
  if(result.data.some(item=>matchProduct(item,applicable)))
    throw Error("Produto da resposta bloqueado pelas regras atuais.");
}
