import { type NextRequest, NextResponse } from "next/server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { resolveDashboardCompanyId, statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { createServiceClient } from "@/lib/supabase/service";
import { loadAutomationPolicy } from "@/lib/automations/dispatch";
import { followUpKind, loadFollowUpResults } from "@/lib/automations/follow-up-results";
import { activityCsv, type Activity } from "@/lib/automations/activity-display";
import { agendaLocalInstant, shiftDate } from "@/lib/automations/calendar-view";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
const invalid=(error:string,status=400)=>NextResponse.json({error},{status,headers});

export async function GET(request: NextRequest) {
  const workspace=await getOperationWorkspace();
  if(!workspace) return invalid("Sessão obrigatória.",401);
  const query=request.nextUrl.searchParams;
  let org:string;
  try {
    org=resolveDashboardCompanyId({workspace,requestedCompanyId:query.get("companyId")});
  } catch(error) {
    return invalid("Empresa indisponível nesta sessão.",statusForDashboardCompanyScopeError(error,403));
  }
  try {
    const client=createServiceClient();
    const mode=query.get("mode");
    if(mode==="results"){
      const days=Number(query.get("days"));
      if(![1,7,30,90].includes(days)) return invalid("Período inválido.");
      return NextResponse.json(await loadFollowUpResults(client,org,days),{headers});
    }
    if(mode!=="live" && mode!=="csv") return invalid("Consulta inválida.");
    const timezone=(await loadAutomationPolicy(client,org))?.timezone || "America/Sao_Paulo";
    const from=query.get("from")??"", to=query.get("to")??"";
    let lower="",upper="";
    if(mode==="csv"){
      const valid=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && shiftDate(v,0)===v;
      if(!valid(from)||!valid(to)||to<from) return invalid("Confira as datas do relatório.");
      lower=agendaLocalInstant(from+"T00:00",timezone);
      upper=agendaLocalInstant(shiftDate(to,1)+"T00:00",timezone);
    }
    const items:Activity[]=[];
    const size=mode==="csv"?500:100;
    for(let offset=0;;offset+=size){
      let q=client.from("automation_dispatches")
        .select("id,journey,status,scheduled_for,sent_at,reason,created_at,updated_at,event_data,leads(display_name)")
        .eq("organization_id",org);
      if(mode==="csv") q=q.gte("updated_at",lower).lt("updated_at",upper);
      const {data,error}=await q.order("updated_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+size-1);
      if(error) throw new Error("activity");
      for(const record of data??[]){
        const {event_data,leads,...row}=record;
        items.push({...row,journey:followUpKind({...row,event_data}),leads:Array.isArray(leads)?leads[0]:leads});
      }
      if(mode==="live"||!data||data.length<size) break;
      if(items.length>=50000) return invalid("O período reúne 50 mil ou mais registros. Divida o relatório em períodos menores.");
    }
    items.reverse();
    if(mode==="csv") return new Response(activityCsv(items,timezone),{headers:{...headers,
      "Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":'attachment; filename="atividade-'+from+'-'+to+'.csv"'}});
    return NextResponse.json({items,timezone},{headers});
  }catch{return invalid("Não foi possível consultar o histórico da empresa. Tente novamente.",500);}
}
