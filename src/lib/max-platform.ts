import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
import {readCapacity} from "@/lib/infrastructure/capacity-server";
import {capacityAlerts,capacityStale,type CapacitySnapshot} from "@/lib/infrastructure/capacity";
import {assertOrganicPublishingAccess} from "@/lib/meta/organic-publishing-access";
import {assertPublishingContract,assertPublishingWrite} from "@/lib/billing/publishing-service-access";
import {requireMetaCompanyAccess} from "@/lib/meta/company-access";
import {publishingOverview,reviewSocialDestinations,approveSocialPost} from "@/lib/social/publishing";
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

type SocialInput={action:string;postId:string;revision:number;accounts?:unknown};
export async function socialReport(client:SupabaseClient,actor:string,input:SocialInput){
  const {data}=await client.from("organizations").select("id").eq("slug","connectyhub-platform-whatsapp")
    .eq("plan_code","internal").eq("status","active").single();
  if(!data)throw Error("Conta interna indisponível");
  const org=data.id as string;
  const company=await requireMetaCompanyAccess({publishing:true,client,userId:actor,companyId:org});
  await assertOrganicPublishingAccess(client,org);
  if(input.action==="social_overview"){
    const s=await publishingOverview(client,org,"admin");
    return {company:"ConnectyHub",metaPaused:s.metaPaused,facebookVideoEnabled:s.facebookVideoEnabled,
      accounts:Object.values(s.accounts).map(a=>({target:a.target,label:a.label,connected:a.connected,ready:a.ready,enabled:a.availability?.enabled})),
      posts:s.posts.slice(0,30).map(p=>({postId:p.id,revision:p.revision,state:p.state,scheduledFor:p.scheduled_for,
        title:p.draft?.title,mediaId:p.draft?.mediaId,targets:p.draft?.targets})),
      media:s.media.slice(0,30).map(m=>({id:m.id,title:m.title})),
      deliveries:s.deliveries.slice(0,50).map(d=>({postId:d.post_id,target:d.target,status:d.status}))};
  }
  if(!["owner","admin"].includes(company.role))throw Error("Sem acesso");
  await assertPublishingWrite({client,organizationId:org});
  await assertPublishingContract(org,client);
  const {data:row}=await client.from("social_posts").select("draft,revision,state").eq("organization_id",org).eq("id",input.postId).single();
  if(!row||row.state!=="draft"||row.revision!==input.revision)return {error:"Rascunho ausente ou alterado. Consulte o estado antes de prosseguir."};
  const draft=parseSocialDraft(row.draft);
  if(draft.targets.some(t=>t.startsWith("whatsapp")))return {error:"Este rascunho inclui WhatsApp. Revise os destinatários no painel."};
  if(input.action==="social_publish"){
    const accounts=await reviewSocialDestinations(client,org,input.postId,"admin");
    return {preview:true,id:input.postId,revision:input.revision,label:draft.title,accounts,
      change:{title:draft.title,targets:draft.targets,mediaId:draft.mediaId,privacy:draft.youtube?.privacy}};
  }
  if(input.action!=="social_confirm"||!Array.isArray(input.accounts))throw Error("Falta a revisão dos destinos");
  const result=await approveSocialPost(client,org,actor,input.postId,input.revision,null,input.accounts,"admin");
  try{await inngest.send({name:"connectyhub/social.delivery.requested",data:{}})}catch{/* cron resumes the durable queue */}
  return {queued:true,postId:input.postId,message:result.message};
}
