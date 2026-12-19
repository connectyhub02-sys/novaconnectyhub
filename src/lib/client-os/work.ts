import "server-only";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { createServiceClient } from "@/lib/supabase/service";
import { getOrganizationBillingAccess } from "@/lib/billing/trial";
import { getInternalRoster } from "@/lib/admin/operation-roster";
import { readOffice } from "./read-office";
import { getCompanyActivity } from "./business-activity";
import { companyJournal, recordAgentWork } from "./agent-journal";
import { activityFormations } from "@/lib/admin/agent-school";
import { activityLabel } from "@/lib/whatsapp/activity-profile";
import { availableSkills, teamMembers, whatsappAttendant, type Assignment, type OfficeView, type Space, type TeamMember } from "./coordination";

export type Scope={org:string;actor:string;plan:string|null;shell:Space;canManage:boolean};
export async function officeScope(request:Request):Promise<Scope|null>{
  const params=new URL(request.url).searchParams;
  const shell=params.get("shell");
  if(shell!=="admin" && shell!=="client")return null;
  const w=shell==="admin"?await getMetaWorkspace():await getCurrentWorkspace();
  const org=w?.organization;
  if(!w||!org||org.id!==params.get("companyId"))return null;
  if(shell==="admin" && (!w.profile.isPlatformAdmin||org.planCode!=="internal"))return null;
  if(shell==="client" && org.planCode==="internal")return null;
  const access=await getOrganizationBillingAccess({organizationId:org.id});
  if(!["paid_active","paid_no_credits","trial_active","trial_low_credits"].includes(access.state))return null;
  return {org:org.id,actor:w.user.id,shell,plan:access.planCode,canManage:["owner","admin"].includes(org.role)};
}
const fields="id,skill,version,brief,status,created_at,origin";
export async function changeWork(scope:Scope, body:Record<string,unknown>, native=false) {
  if(!scope.canManage || typeof body.id!=="string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.id))return null;
  const db=createServiceClient();
  if(body.action==="prepare"){
    const skill=availableSkills(scope.plan,scope.shell).find(s=>s.id===body.skill);
    const brief=typeof body.brief==="string"?body.brief.trim():"";
    if(!skill||brief.length<3||brief.length>900)return null;
    const row={id:body.id,organization_id:scope.org,actor_id:scope.actor,origin:native?"max":scope.shell,skill:skill.id,version:skill.version,brief};
    const result=await db.from("office_work").upsert(row,{onConflict:"id",ignoreDuplicates:true});
    if(result.error)throw Error("Falha ao preparar");
    if(scope.shell==="client")await recordAgentWork(db,{organizationId:scope.org,roleId:skill.id,kind:"task_received",dedupeKey:`work:${row.id}`,
      summary:`Recebeu tarefa${native?" do Max":""}: ${brief.slice(0,300)}`});
    const {data}=await db.from("office_work").select(fields).eq("organization_id",scope.org).eq("actor_id",scope.actor).eq("id",row.id).maybeSingle();
    if(data?.brief===brief && data.skill===skill.id && data.version===skill.version && data.origin===row.origin)return data as Assignment;
    return null;
  }
  if(native || (body.action!=="reviewed" && body.action!=="cancelled"))return null;
  const {data}=await db.from("office_work").update({status:body.action,resolved_at:new Date().toISOString()})
    .eq("organization_id",scope.org).eq("id",body.id).eq("status","prepared").select(fields).maybeSingle();
  return data as Assignment|null;
}

export async function officeView(scope:Scope,includeTasks=true):Promise<OfficeView>{
  const db=createServiceClient(), internal=scope.shell==="admin", org=scope.org;
  const [staff,snapshot,runs,work,ai,pauses,started_]=await Promise.all([
    internal?getInternalRoster(org):null,
    internal?null:readOffice(org),
    internal?db.from("agent_runs").select("agent_id").eq("organization_id",org).eq("run_status","running").is("finished_at",null)
      .gte("started_at",new Date(Date.now()-300000).toISOString()).lte("started_at",new Date().toISOString()).limit(500):null,
    includeTasks&&scope.canManage?db.from("office_work").select(fields).eq("organization_id",org).order("created_at",{ascending:false}).limit(20):null,
    db.from("ai_requests").select("id").eq("organization_id",org).like("idempotency_key","studio:%")
      .eq("status","processing").gte("created_at",new Date(Date.now()-180000).toISOString()).limit(1),
    db.from("office_skill_pauses").select("skill"),
    // Whether the company ever gave the office a job: until then the team waits in the meeting room.
    db.from("office_work").select("id").eq("organization_id",org).limit(1),
  ]);
  const active=new Set(runs?.data?.map(row=>row.agent_id));
  const people:TeamMember[]=internal?(staff??[]).map(a=>({id:a.id,name:a.name,sector:"support",human:true,
    state:active.has(a.id)?"Em atendimento":a.paused?"Pausado":a.channel,working:active.has(a.id),idle:!active.has(a.id)&&!!a.paused})):(snapshot?.attendants??[]).map(whatsappAttendant);
  const started=!!started_?.data?.length||people.some(p=>p.working||!p.idle);
  const pausedSkills=pauses.data?.map(row=>row.skill)??availableSkills(scope.plan,scope.shell).map(s=>s.id);
  return {organizationId:org,observedAt:new Date().toISOString(),floor:internal?29:snapshot?.floor??null,
    plan:scope.plan,canManage:scope.canManage,tasks:pauses.error?null:work?.data??null,
    paused:pausedSkills,
    partial:(internal?!staff||!!runs?.error:!snapshot?.floor||snapshot.partial)||!!ai.error||!!work?.error||!!pauses.error,
    ...await withFormations(db,org,teamMembers(scope.plan,people,!!ai.data?.length,started))};
}

export async function internalOffice(input:Record<string,unknown>,actor:string) {
  const {data}=await createServiceClient().from("organizations").select("id").eq("slug","connectyhub-platform-whatsapp")
    .eq("plan_code","internal").eq("status","active").single();
  if(!data)throw Error();
  const scope:Scope={org:data.id,shell:"admin",actor,plan:"internal",canManage:true};
  if(input.action==="office_prepare"){
    const task=await changeWork(scope,{action:"prepare",id:input.receiptId,skill:input.query,brief:input.prompt},true);
    if(!task)throw Error();
    return {id:task.id,status:task.status,skill:task.skill,version:task.version};
  }
  const result=await officeView(scope);
  return {...result,tasks:result.tasks?.map(t=>({id:t.id,skill:t.skill,status:t.status,version:t.version}))??null,
    skills:availableSkills(scope.plan,"admin").filter(s=>!result.paused.includes(s.id)).map(s=>({id:s.id,title:s.title,version:s.version}))};
}

/** Decorates the team with the company's business activity and each role's formation for it. */
async function withFormations(db:ReturnType<typeof createServiceClient>,org:string,members:TeamMember[]){
  const [activity,journal]=await Promise.all([getCompanyActivity(db,org).catch(()=>null),companyJournal(db,org,40).catch(()=>[])]);
  if(!activity)return {activity:null,journal,members};
  const formations=await activityFormations(db,activity).catch(()=>new Map());
  return {activity:{id:activity,label:activityLabel(activity)??activity},journal,
    members:members.map(m=>({...m,formation:formations.get(m.human?"support":m.id)}))};
}
