import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { assertBillableAccess } from "@/lib/billing/trial";
import { createServiceClient } from "@/lib/supabase/service";
import { encryptCredentialValue } from "@/lib/security/credentials-crypto";
import { buildGoogleAuthorizationUrl,exchangeGoogleAuthorizationCode,getAppBaseUrl,loadGoogleGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { calendarScope,googleRequest,listBusy,CalendarProblem } from "./agenda-google-api";

export async function calendarOwner(){
  const w=await getOperationWorkspace();
  if(!w?.organization || !["owner","admin"].includes(w.organization.role)) return null;
  const client=createServiceClient(),org=w.organization.id;
  await assertBillableAccess({organizationId:org,client});
  return {client,org,user:w.user.id,admin:w.profile.isPlatformAdmin,internal:w.organization.planCode==="internal"};
}

export async function startCalendar(owner:NonNullable<Awaited<ReturnType<typeof calendarOwner>>>,resourceId:string){
  const {client,org,user}=owner;
  const config=await loadGoogleGuidedOAuthConfig({client});
  const state=randomUUID();
  const table=client.from("customer_agenda_google_states");
  await table.delete().lt("expires_at",new Date().toISOString());
  const pending=await client.from("customer_agenda_google_states").insert({state,organization_id:org,
    resource_id:resourceId,user_id:user,expires_at:new Date(Date.now()+600000).toISOString()});
  if(pending.error) throw new Error("calendar_state");
  const url=new URL(buildGoogleAuthorizationUrl({config:{...config,scopes:["openid","email",calendarScope]},state:"agenda_"+state}));
  url.searchParams.set("include_granted_scopes","false");
  url.searchParams.set("prompt","select_account consent");
  return url.toString();
}

export async function finishCalendar(state:string,code?:string){
  const back=new URL("/dashboard/agenda",getAppBaseUrl());
  let outcome="error";
  try{
    const owner=await calendarOwner();
    if(!owner) throw new Error("session");
    const {client,org,user}=owner;
    if(!owner.admin || !owner.internal) throw new Error("scope");
    if(owner.admin) back.pathname="/admin/operacao/agenda";
    const result=await client.from("customer_agenda_google_states").delete().eq("state",state.slice(7))
      .eq("organization_id",org).eq("user_id",user).gt("expires_at",new Date().toISOString()).select("resource_id").single();
    if(!result.data) throw new Error("expired");
    if(!code) throw new CalendarProblem("denied");
    const token=await exchangeGoogleAuthorizationCode({config:await loadGoogleGuidedOAuthConfig({client}),code});
    if(!token.scope?.split(" ").includes(calendarScope)) throw new CalendarProblem("permission");
    const identity=await googleRequest<{email:string;verified_email:boolean}>("https://www.googleapis.com/oauth2/v2/userinfo",token.access_token!);
    if(!identity.data?.email || !identity.data.verified_email) throw new CalendarProblem("identity");
    // Check the project, account and Calendar API before publishing a connection.
    await listBusy(token.access_token!,new Date().toISOString(),new Date(Date.now()+60000).toISOString());
    const existing=await client.from("customer_agenda_google_connections").select("id,account")
      .eq("organization_id",org).eq("resource_id",result.data.resource_id).maybeSingle();
    if(existing.error) throw new Error("calendar_connection");
    if(existing.data && existing.data.account!==identity.data.email) throw new CalendarProblem("account");
    const values={connected_by:user,refresh_encrypted:encryptCredentialValue(token.refresh_token!),connected_at:new Date().toISOString()};
    const target=client.from("customer_agenda_google_connections");
    const saved=existing.data?await target.update(values).eq("id",existing.data.id).eq("organization_id",org).select("id").single()
      :await target.insert({...values,resource_id:result.data.resource_id,organization_id:org,account:identity.data.email}).select("id").single();
    if(saved.error) throw new Error("calendar_save");
    outcome="connected";
  }catch(e){
    // Reason only: never the code, the tokens or the account.
    console.error("google_connection_failed","agenda",e instanceof Error?e.message:"unknown");
    if(e instanceof CalendarProblem) outcome=e.message;
  }
  back.searchParams.set("agendaGoogle",outcome);
  return NextResponse.redirect(back,{headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
}
