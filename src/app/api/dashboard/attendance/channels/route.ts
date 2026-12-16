import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { requireMetaCompanyAccess } from "@/lib/meta/company-access";
import { createServiceClient } from "@/lib/supabase/service";
import { linkedChannels, privateThreads } from "@/lib/leads/private-channels";
import { historyUuidPattern } from "@/lib/client-os/attendance-history-cursor";

const fail=(error:string,status=400)=>NextResponse.json({error},{status});
export async function POST(request:Request) {
  const workspace=await getCurrentWorkspace();
  if(!workspace) return fail("Sessão obrigatória.",401);
  const body=await request.json().catch(()=>null);
  const {companyId,leadId,conversationId,otherId,action}=body??{};
  if(!["list","link","unlink"].includes(action) || ![companyId,leadId,conversationId,...(action==="list"?[]:[otherId])]
    .every(id=>typeof id==="string" && historyUuidPattern.test(id))) return fail("Dados inválidos.");
  const client=createServiceClient();
  const company=await requireMetaCompanyAccess({companyId,userId:workspace.user.id,client}).catch(()=>null);
  if(!company || company.status!=="active") return fail("Empresa indisponível.",403);
  const canEdit=["owner","admin"].includes(company.role);
  if(action!=="list" && (!canEdit || body.confirmed!==true)) return fail("Confirmação do administrador necessária.",403);
  try {
    const threads=await privateThreads(client,companyId,action==="list"?[conversationId]:[conversationId,otherId]);
    const current=threads.find(t=>t.id===conversationId && t.lead_id===leadId);
    if(!current) return fail("Escolha uma conversa privada.",404);
    const members=await linkedChannels(client,companyId,leadId);
    if(action!=="list"){
      const other=threads.find(t=>t.id===otherId && t.channel!==current.channel && t.lead_id!==leadId);
      if(!other || members.some(m=>m.lead_id===leadId && m.conversation_id!==conversationId)) return fail("Canais incompatíveis.",409);
      if(action==="link"){
        const pair=[current,other];
        const leads=await client.from("leads").select("id,channel,status,metadata").eq("organization_id",companyId).in("id",pair.map(t=>t.lead_id));
        if(leads.error || !pair.every(t=>leads.data.some(l=>l.id===t.lead_id && l.channel===t.channel && l.status!=="archived" && !l.metadata?.merged_into)))
          return fail("Confira as fichas selecionadas.",409);
        const group=members[0]?.group_id ?? crypto.randomUUID();
        const result=await client.from("lead_private_channels").insert((members.length?[other]:pair).map(t=>({
          organization_id:companyId,lead_id:t.lead_id,conversation_id:t.id,channel:t.channel,group_id:group,confirmed_by:workspace.user.id,
        })));
        if(result.error) return fail("Canal já vinculado. Confira as duas fichas antes de continuar.",409);
      }else{
        if(!members.some(m=>m.conversation_id===otherId)) return fail("Vínculo não encontrado.",404);
        const result=await client.from("lead_private_channels").delete().eq("organization_id",companyId)
          .eq("group_id",members[0].group_id).in("conversation_id",members.length===2?[conversationId,otherId]:[otherId]);
        if(result.error) throw result.error;
      }
    }
    const updated=action==="list"?members:await linkedChannels(client,companyId,leadId);
    const peers=updated.filter(m=>m.lead_id!==leadId);
    const records=peers.length?await client.from("leads").select("id,display_name,phone_number,metadata,last_event_summary")
      .eq("organization_id",companyId).in("id",peers.map(m=>m.lead_id)):{data:[],error:null};
    if(records.error) throw records.error;
    return NextResponse.json({canEdit,channels:peers.map(m=>{
      const l=records.data.find(r=>r.id===m.lead_id);
      return {id:m.lead_id,conversationId:m.conversation_id,channel:m.channel,name:l?.display_name,
        phone:m.channel==="whatsapp"?l?.phone_number:null,
        viaButton:m.confirmation_source==="whatsapp_code" || members.some(row=>row.lead_id===leadId && row.confirmation_source==="whatsapp_code"),
        summary:l?.metadata?.lead_memory?.summary || l?.metadata?.ai_summary || l?.last_event_summary};
    })},{headers:{"Cache-Control":"no-store"}});
  }catch{return fail("Não foi possível consultar os canais.",503);}
}