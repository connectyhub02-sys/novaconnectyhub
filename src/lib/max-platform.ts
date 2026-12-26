import "server-only";
import {networkGroups,groupMetrics,findGroups,saveGroup,type GroupRequest} from "@/lib/max-social-groups";
import type {SupabaseClient} from "@supabase/supabase-js";
import {readCapacity} from "@/lib/infrastructure/capacity-server";
import {capacityAlerts,capacityStale,type CapacitySnapshot} from "@/lib/infrastructure/capacity";
import {assertOrganicPublishingAccess} from "@/lib/meta/organic-publishing-access";
import {assertPublishingContract,assertPublishingWrite} from "@/lib/billing/publishing-service-access";
import {requireMetaCompanyAccess} from "@/lib/meta/company-access";
import {cachedSocialInsights} from "@/lib/social/insights-storage";
import {validSocialId} from "@/lib/social/insights-model";
import {isSocialProvider} from "@/lib/social/policy";
import {readHistory} from "@/lib/social/history-scan";
import {loadInboxContext,readInboxPosts} from "@/lib/meta/inbox-content";
import {readProviderContent} from "@/lib/social/provider-content";
import {saveSocialDraft,publishingOverview,reviewSocialDestinations,approveSocialPost} from "@/lib/social/publishing";
import {parseSocialDraft} from "@/lib/social/publishing-policy";
import {inngest} from "@/lib/inngest/client";

export function summarizeCapacity(s:CapacitySnapshot){
  const stale=capacityStale(s);
  const storage=(value:CapacitySnapshot["memory"])=>({
    percent:value.percent, totalGiB:+(value.total/2**30).toFixed(2),usedGiB:+(value.used/2**30).toFixed(2),
    availableGiB:+(value.available/2**30).toFixed(2),
  });
  return {observedAt:s.observedAt,stale,sampleSeconds:s.sampleSeconds,cpu:s.cpu,memory:storage(s.memory),
    disk:storage(s.disk),alerts:capacityAlerts(s,stale),servicesAvailable:s.servicesAvailable,
    services:s.servicesAvailable?s.services.map(x=>({name:x.name,state:x.state,health:x.health,cpuCores:x.cpuCores,
      memoryMiB:x.memoryUsed===null?null:Math.round(x.memoryUsed/2**20)})):[]};
}

// Read-only metrics, same access as GET /api/admin/infrastructure/capacity.
// The calling route has verified the platform administrator and the device permission.
export async function capacityReport(){
  try{return summarizeCapacity(await readCapacity())}
  catch{return {error:"Coleta de capacidade da VPS indisponível. Não estime o uso."}}
}

type SocialInput=GroupRequest & {action:string;postId:string;revision:number;accounts?:unknown;network?:string;externalId?:string;
  title?:string;caption?:string;startSec?:number;mediaId?:string;targets?:string[];copy?:boolean;
  privacy?:string;madeForKids?:boolean;synthetic?:boolean};
export async function socialReport(client:SupabaseClient,actor:string,input:SocialInput){
  const {data}=await client.from("organizations").select("id").eq("slug","connectyhub-platform-whatsapp")
    .eq("plan_code","internal").eq("status","active").single();
  if(!data)throw Error("Conta interna indisponível");
  const org=data.id as string;
  const company=await requireMetaCompanyAccess({publishing:true,client,userId:actor,companyId:org});
  await assertOrganicPublishingAccess(client,org);
  if(input.action==="social_groups"||input.action==="social_scan")return findGroups(client,org,input);
  if(input.action==="social_metrics"){
    const network=input.network;
    if(network!=="facebook"&&network!=="instagram"&&(!network||!isSocialProvider(network)))return {error:"Informe uma rede conectada."};
    if(input.externalId){
      if(!validSocialId(network,input.externalId))return {error:"Identificador externo inválido."};
      if(input.individual!==true){
        const group=(await networkGroups(client,org,network)).get(input.externalId);
        if(group)return groupMetrics(client,org,group);
      }
      const rows=await cachedSocialInsights(client,org,network,[input.externalId],true);
      const item=rows[input.externalId];
      if(!item)return {error:"Métricas indisponíveis para a conta conectada."};
      const {network:target,id,fetchedAt,values,missingPermissions,unavailableReason,period,since,until,rangeMetrics}=item;
      return {network:target,externalId:id,fetchedAt,values,missingPermissions,unavailableReason,period,since,until,rangeMetrics};
    }
    const offset=input.offset??0;
    if(offset){
      // Later pages come from the same full reading as social_scan, so no post repeats or goes missing.
      const {entries,history:[state],reading}=await readHistory(client,org,[network]);
      if(reading&&entries.length<offset+20)return {network,status:"reading",read:entries.length,note:"Ainda lendo o histórico. Repita a mesma consulta."};
      const indexed=await networkGroups(client,org,network);
      return {network,posts:entries.slice(offset,offset+20).map(p=>({externalId:p.id,groupId:indexed.get(p.id)?.id,timestamp:p.timestamp,title:p.title,caption:p.caption.slice(0,180)})),
        total:entries.length,state:state.state,reason:state.reason,nextOffset:offset+20<entries.length?offset+20:null};
    }
    const page=network==="facebook"||network==="instagram"
      ?await readInboxPosts(await loadInboxContext(client,org),network)
      :await readProviderContent(client,org,network);
    const indexed=await networkGroups(client,org,network);
    return {network,posts:page.posts.slice(0,20).map(p=>({externalId:p.id,groupId:indexed.get(p.id)?.id,timestamp:p.timestamp,
      title:"title" in p?p.title:undefined,caption:p.caption?.slice(0,180)})),
      more:Boolean(page.after)||page.posts.length>20,nextOffset:page.after||page.posts.length>20?20:null,missingPermissions:"missingPermissions" in page?page.missingPermissions:undefined};
  }
  if(input.action==="social_overview"){
    const s=await publishingOverview(client,org,"admin");
    return {company:"ConnectyHub",groupLookup:"Para métricas consulte social_groups por título ou data.",metaPaused:s.metaPaused,facebookVideoEnabled:s.facebookVideoEnabled,
      accounts:Object.values(s.accounts).map(a=>({target:a.target,label:a.label,connected:a.connected,ready:a.ready,enabled:a.availability?.enabled})),
      posts:s.posts.slice(0,30).map(p=>({postId:p.id,revision:p.revision,state:p.state,scheduledFor:p.scheduled_for,
        title:p.draft?.title,mediaId:p.draft?.mediaId,targets:p.draft?.targets})),
      media:s.media.slice(0,30).map(m=>({id:m.id,title:m.title})),
      deliveries:s.deliveries.slice(0,50).map(d=>({postId:d.post_id,externalId:d.provider_id,target:d.target,status:d.status}))};
  }
  if(!["owner","admin"].includes(company.role))throw Error("Sem acesso");
  await assertPublishingWrite({client,organizationId:org});
  await assertPublishingContract(org,client);
  if(input.action==="social_group"||input.action==="social_group_confirm")return saveGroup(client,org,actor,input);
  if(input.action==="social_draft"&&!input.postId){
    if(!input.mediaId||!Array.isArray(input.targets)||!input.targets.length||input.targets.some(t=>!["facebook","instagram","threads","x","linkedin","youtube"].includes(t)))
      return {error:"Indique um vídeo da biblioteca e destinos compatíveis. TikTok exige configurações no painel."};
    if(input.targets.includes("youtube") && (!["public","private","unlisted"].includes(input.privacy??"") ||
        typeof input.madeForKids!=="boolean" || typeof input.synthetic!=="boolean"))
      return {error:"Informe a visibilidade do YouTube, se é para crianças e se há conteúdo sintético."};
    const draft={mediaId:input.mediaId,targets:input.targets,title:input.title,caption:input.caption??"",captions:{},
      trims:input.startSec===undefined?undefined:Object.fromEntries(input.targets.map(t=>[t,{startSec:input.startSec}])),
      timezone:"America/Sao_Paulo",youtube:input.targets.includes("youtube")?
        {privacy:input.privacy,madeForKids:input.madeForKids,synthetic:input.synthetic}:undefined};
    return {draft:await saveSocialDraft(client,org,actor,draft,undefined,undefined,"admin"),published:false};
  }
  const {data:row}=await client.from("social_posts").select("draft,revision,state").eq("organization_id",org).eq("id",input.postId).single();
  if(!row||(row.state!=="draft"&&!(input.action==="social_draft"&&input.copy===true))||row.revision!==input.revision)return {error:"Rascunho ausente ou alterado. Consulte o estado antes de prosseguir."};
  const draft=parseSocialDraft(row.draft);
  if(draft.targets.some(t=>t.startsWith("whatsapp")))return {error:"Este rascunho inclui WhatsApp. Revise os destinatários no painel."};
  if(input.action==="social_draft"){
    if(input.title===undefined && input.caption===undefined && input.startSec===undefined && !input.copy)
      return {error:"Informe a alteração pretendida."};
    if(input.title!==undefined){draft.title=input.title;draft.titles={};}
    if(input.caption!==undefined){draft.caption=input.caption;draft.captions={};}
    if(input.startSec!==undefined)draft.trims=Object.fromEntries(draft.targets.map(t=>[t,{startSec:input.startSec}]));
    if(input.copy&&draft.tiktok)draft.tiktok.consent=false;
    const result=await saveSocialDraft(client,org,actor,draft,input.copy?undefined:input.postId,input.copy?undefined:row.revision,"admin");
    return {draft:result,published:false,copied:input.copy===true};
  }
  if(input.action==="social_publish"){
    const accounts=await reviewSocialDestinations(client,org,input.postId,"admin");
    return {preview:true,id:input.postId,revision:input.revision,label:draft.title,accounts,
      change:{title:draft.title,targets:draft.targets,mediaId:draft.mediaId,mediaIds:draft.mediaIds,titles:draft.titles,
        privacy:draft.targets.includes("youtube")?draft.youtube.privacy:undefined}};
  }
  if(input.action!=="social_confirm"||!Array.isArray(input.accounts))throw Error("Falta a revisão dos destinos");
  const result=await approveSocialPost(client,org,actor,input.postId,input.revision,null,input.accounts,"admin");
  try{await inngest.send({name:"connectyhub/social.delivery.requested",data:{}})}catch{/* cron resumes the durable queue */}
  return {queued:true,postId:input.postId,message:result.message};
}
