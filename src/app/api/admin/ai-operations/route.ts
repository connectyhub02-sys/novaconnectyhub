import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { createServiceClient } from "@/lib/supabase/service";
export async function GET(request:Request){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 const db=createServiceClient(), params=new URL(request.url).searchParams;
 const pending=params.get("pending")==="1", paged=params.has("page");
 const page=Number(params.get("page")??1),size=paged?8:200;
 if(!Number.isSafeInteger(page)||page<1||page>1000000)return NextResponse.json({error:"Página inválida."},{status:400});
 const since=new Date(Date.now()-86400000).toISOString();
 const count=()=>db.from("ai_requests").select("id",{head:true,count:"exact"});
 const overview=async()=>{
   const [calls,completed,failed,active,uncertain,keys,projects]=await Promise.all([
     count().gte("created_at",since),count().gte("created_at",since).eq("status","completed"),
     count().gte("created_at",since).eq("status","failed"),count().in("status",["preparing","reserved","processing"]),
     count().eq("status","uncertain"),db.from("ai_api_keys").select("id",{head:true,count:"exact"}).eq("status","active"),
     db.from("ai_projects").select("id",{head:true,count:"exact"}).eq("status","active")
   ]);
   if([calls,completed,failed,active,uncertain,keys,projects].some(r=>r.error||r.count==null))return null;
   return {calls:calls.count,completed:completed.count,failed:failed.count,active:active.count,pending:uncertain.count,
     keys:keys.count,projects:projects.count,at:new Date().toISOString()};
 };
 let query=db.from("ai_requests").select("id,organization_id,project_id,status,model_id,reserved_credits,charged_credits,error_code,created_at,result_snapshot,organizations(name),ai_projects(name),usage_events(provider_cost,input_tokens,output_tokens)",{count:"exact"});
 if(pending)query=query.eq("status","uncertain");
 const [{data,error,count:total},summary]=await Promise.all([
   query.order("created_at",{ascending:pending}).order("id").range((page-1)*size,page*size-1),
   paged?overview():null
 ]);
 return NextResponse.json(error?{error:"Não foi possível consultar as chamadas."}:{summary,total,size,
   requests:(data??[]).map(r=>({...r,result_snapshot:undefined,has_result:!!r.result_snapshot}))},
   {status:error?503:200,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 const body=await request.json().catch(()=>null);
 if(!body?.requestId||typeof body.reason!=="string"||body.reason.trim().length<15)return NextResponse.json({error:"Descreva a conferência realizada (mínimo 15 caracteres)."},{status:422});
 const {error}=await createServiceClient().rpc("release_uncertain_ai_request",{p_request:body.requestId,p_actor:auth.userId,p_reason:body.reason.trim().slice(0,2000)});
 return NextResponse.json(error?{error:"A solicitação mudou de estado ou não pode ser liberada."}:{ok:true},{status:error?409:200});
}
