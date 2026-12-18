import {requirePlatformAdmin} from "@/lib/supabase/admin-auth";
import {createServiceClient} from "@/lib/supabase/service";
import {aiModelDefinition} from "@/lib/ai-api/model-catalog";
import {getCurrentWorkspace} from "@/lib/supabase/profile";

export async function GET(){
  if(await requirePlatformAdmin() instanceof Response)return Response.json({},{status:403});
  const {data,error}=await createServiceClient().from("office_image_keys").select("organization_id,key_id");
  return Response.json(data??[],{status:error?503:200,headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(req:Request){
  if(!req.headers.get("content-type")?.startsWith("application/json")||req.headers.get("sec-fetch-site")==="cross-site"||await requirePlatformAdmin() instanceof Response)return Response.json({},{status:403});
  const w=await getCurrentWorkspace();
  if(!w?.profile.isPlatformAdmin)return Response.json({},{status:403});
  const body=await req.json().catch(()=>null);
  if(typeof body?.org!=="string"||typeof body.key!=="string")return Response.json({},{status:400});
  const db=createServiceClient();
  if(body.action==="remove"){
    const {data}=await db.from("office_image_keys").delete().eq("organization_id",body.org).eq("key_id",body.key).select("key_id").single();
    return Response.json({removed:!!data},{status:data?200:409});
  }
  if(body.action!=="link")return Response.json({},{status:400});
  const {data:key}=await db.from("ai_api_keys").select("id,model_id,ai_projects!inner(organization_id,status)")
    .eq("id",body.key).eq("status","active").eq("ai_projects.status","active").eq("ai_projects.organization_id",body.org).single();
  if(!key?.model_id||aiModelDefinition(key.model_id)?.family!=="image")return Response.json({},{status:422});
  const {error}=await db.from("office_image_keys").insert({organization_id:body.org,key_id:key.id,configured_by:w.user.id});
  return Response.json({linked:!error},{status:error?409:200});
}
