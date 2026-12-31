import { NextResponse,type NextRequest } from "next/server";
import { calendarOwner,startCalendar } from "@/lib/automations/agenda-google-oauth";
import { readAgendaActivation, requireAgendaActivation } from "@/lib/automations/agenda-activation";

export const dynamic="force-dynamic";
const reject=(error:string,status=400)=>NextResponse.json({error},{status});

export async function POST(request:NextRequest){
  if(!request.headers.get("content-type")?.startsWith("application/json") || request.headers.get("sec-fetch-site")==="cross-site")
    return reject("Solicitação inválida.",403);
  try{
    const owner=await calendarOwner();
    if(!owner) return reject("Somente o proprietário ou administrador pode conectar uma conta Google.",403);
    const {client,org}=owner;
    const body=await request.json();
    if(body.companyId!==org) return reject("Empresa fora do painel atual.",403);
    // Customers use the ConnectyHub calendar. The Google link stays only in our own operation.
    const own=owner.admin && owner.internal;
    if(!own && body.action!=="disconnect") return reject("A agenda da ConnectyHub funciona sem o Google. Para reuniões online, coloque o link da sua sala no atendimento.",403);
    if(body.action==="connections"){
      const [settings,resources,connections]=await Promise.all([
        readAgendaActivation(client,org),
        client.from("customer_agenda_resources").select("id,name,service_name,kind,capacity,enabled,google_connected").eq("organization_id",org).is("removed_at",null).order("service_name"),
        client.from("customer_agenda_google_connections").select("resource_id,account,meet,invite_email").eq("organization_id",org),
      ]);
      if(resources.error || connections.error) return reject("Não foi possível consultar os calendários.",503);
      return NextResponse.json({enabled:settings.enabled,resources:resources.data,connections:connections.data},{headers:{"Cache-Control":"no-store"}});
    }
    if(body.action==="retry"){
      const updated=await client.from("customer_agenda_bookings").update({google_sync_status:"pending",google_due_at:new Date().toISOString(),google_attempts:0,google_problem:null})
        .eq("organization_id",org).eq("id",body.bookingId).eq("google_sync_status","failed").in("status",["booked","cancelled"]).select("id").single();
      if(updated.error) return reject("Atualize o compromisso antes de tentar novamente.");
      return NextResponse.json({ok:true});
    }
    const id=body.resourceId;
    if(typeof id!=="string") return reject("Escolha o atendimento.");
    const resource=await client.from("customer_agenda_resources").select("id,kind,capacity,google_connected")
      .eq("organization_id",org).eq("id",id).maybeSingle();
    if(!resource.data) return reject("Atendimento indisponível.",404);
    const connections=client.from("customer_agenda_google_connections");
    if(body.action==="disconnect"){
      const result=await connections.delete().eq("organization_id",org).eq("resource_id",id).select("id").single();
      if(result.error) return reject("Não foi possível desconectar o calendário.");
      return NextResponse.json({ok:true});
    }
    await requireAgendaActivation(client,org);
    if(resource.data.kind!=="service" || resource.data.capacity!==1) return reject("Use um atendimento individual, com uma vaga por vez.");
    if(body.action==="connect") return NextResponse.json({url:await startCalendar(owner,id)});
    if(body.action==="configure" && typeof body.meet==="boolean" && typeof body.inviteEmail==="boolean"){
      const result=await connections.update({meet:body.meet,invite_email:body.inviteEmail})
        .eq("organization_id",org).eq("resource_id",id).select("id").single();
      if(result.error) return reject("Conecte o Google Agenda primeiro.");
      return NextResponse.json({ok:true});
    }
    return reject("Ação inválida.");
  }catch{return reject("Não foi possível acessar a conexão do Google Agenda. Confira as permissões e tente novamente.",422);}
}
