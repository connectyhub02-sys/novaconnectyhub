import {getCurrentWorkspace} from "@/lib/supabase/profile";
import {createServiceClient} from "@/lib/supabase/service";
import {skills} from "@/lib/client-os/team";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
  const w=await getCurrentWorkspace();
  if(!w?.profile.isPlatformAdmin)return reply({},403);
  const {data,error}=await createServiceClient().from("office_skill_pauses").select("skill");
  return error?reply({},503):reply((data??[]).map(row=>row.skill));
}
export async function POST(req:Request){
  const w=await getCurrentWorkspace();
  if(!w?.profile.isPlatformAdmin||!req.headers.get("content-type")?.startsWith("application/json")||req.headers.get("sec-fetch-site")==="cross-site")return reply({},403);
  const body=await req.json().catch(()=>null);
  const skill=skills.find(s=>s.id===body?.skill&&s.version===body.version);
  if(!skill||skill.id==="coordination"||typeof body.paused!=="boolean")return reply({},409);
  const table=createServiceClient().from("office_skill_pauses");
  const result=body.paused?await table.insert({skill:skill.id,version:skill.version,paused_by:w.user.id}):
    await table.delete().eq("skill",skill.id).select("skill").single();
  return result.error?reply({},409):reply({paused:body.paused});
}
