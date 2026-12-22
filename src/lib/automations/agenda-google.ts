import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { loadGoogleGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { CalendarProblem,listBusy,syncGoogleEvent } from "./agenda-google-api";

export { overlapsGoogle } from "./agenda-google-api";

async function calendarToken(client:SupabaseClient,org:string,resource:string,binding?:string){
  let q=client.from("customer_agenda_google_connections").select("refresh_encrypted")
    .eq("organization_id",org).eq("resource_id",resource);
  if(binding) q=q.eq("id",binding);
  const connection=await q.maybeSingle();
  if(connection.error || !connection.data) throw new CalendarProblem("authorization");
  const config=await loadGoogleGuidedOAuthConfig({client});
  const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(7000),
    body:new URLSearchParams({grant_type:"refresh_token",client_id:config.clientId,client_secret:config.clientSecret,
      refresh_token:decryptCredentialValue(connection.data.refresh_encrypted)})});
  const data=await response.json().catch(()=>null);
  if(!response.ok || !data?.access_token) throw new CalendarProblem(data?.error==="invalid_grant"?"authorization":"google_unavailable");
  return data.access_token as string;
}

export async function googleBusy(client:SupabaseClient,org:string,resource:string,from:string,until:string,exclude?:string){
  try {
    return await listBusy(await calendarToken(client,org,resource),from,until,exclude);
  } catch {
    throw new Error("Não foi possível consultar o Google Agenda. Confira a conexão antes de reservar.");
  }
}

export async function syncDueCalendars(client:SupabaseClient) {
  const due=await client.from("customer_agenda_bookings")
    .select("id,organization_id,resource_id,version,starts_at,ends_at,status,google_due_at,google_attempts,google_binding,google_meet,google_invitee")
    .lte("google_due_at",new Date().toISOString()).order("google_due_at").limit(12);
  if(due.error) throw new Error("agenda_google_queue");
  let synced=0;
  // Compare-and-set lease, independent from WhatsApp. No payloads or tokens in worker output.
  const results=await Promise.allSettled((due.data??[]).map(async b=>{
    const lease=new Date(Date.now()+90000).toISOString();
    const scope=()=>client.from("customer_agenda_bookings");
    const attempt=b.google_attempts+1;
    const claim=await scope().update({google_due_at:lease,google_attempts:attempt}).eq("organization_id",b.organization_id)
      .eq("id",b.id).eq("version",b.version).eq("google_due_at",b.google_due_at).select("id").maybeSingle();
    if(claim.error) throw new Error("agenda_google_claim");
    if(!claim.data) return;
    let patch:Record<string,unknown>;
    try {
      const resource=await client.from("customer_agenda_resources").select("service_name").eq("organization_id",b.organization_id)
        .eq("id",b.resource_id).single();
      if(!resource.data) throw new CalendarProblem("resource");
      const token=await calendarToken(client,b.organization_id,b.resource_id,b.google_binding);
      const link=await syncGoogleEvent(token,b,resource.data.service_name,attempt);
      patch={google_sync_status:b.status==="cancelled"?"cancelled":"synced",google_meet_url:link,google_due_at:null,google_problem:null};
    }catch(error){
      const reason=error instanceof CalendarProblem?error.message:"google_unavailable";
      const stop=attempt>=7 || ["authorization","permission","api_disabled","external_change"].includes(reason);
      patch={google_sync_status:stop?"failed":"pending",google_problem:reason,
        google_due_at:stop?null:new Date(Date.now()+Math.min(900000,15000*2**attempt)).toISOString()};
    }
    const result=await scope().update(patch).eq("id",b.id).eq("organization_id",b.organization_id)
      .eq("google_binding",b.google_binding).eq("google_due_at",lease).select("id").maybeSingle();
    if(result.error) throw new Error("agenda_google_save");
    if(result.data && !patch.google_problem) synced++;
  }));
  return {synced,errors:results.filter(r=>r.status==="rejected").length};
}
