import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rpc, record } from "./gateway";
export async function reconcileAiRequests(client: SupabaseClient) {
  const { data, error } = await client.from("ai_requests").select("id,status,result_snapshot,execution_kind")
    .or("status.in.(preparing,reserved),and(status.eq.processing,execution_kind.eq.generation),and(status.eq.uncertain,result_snapshot.not.is.null)").lt("updated_at",new Date(Date.now()-5*60000).toISOString()).order("updated_at").limit(100);
  if(error) throw new Error("Não foi possível consultar a conciliação de IA.");
  let completed=0, released=0, uncertain=0, pending=0;
  for(const r of data??[]) try {
    if(r.result_snapshot) {const snapshot=record(r.result_snapshot);await rpc(client,['ai_resources_v1','external_ai_v3'].includes(String(record(record(snapshot.p_usage).metering).version))?"settle_ai_operation":"finish_ai_request",snapshot);completed++;}
    else if(r.status==="preparing"||r.status==="reserved") {
      // Lock and recheck in SQL: never release a call that started in parallel.
      const expired=await rpc(client,"expire_unstarted_ai_request",{p_request:r.id});
      if(expired.status==='failed')await client.from('ai_resources').update({status:'failed',updated_at:new Date().toISOString()}).eq('request_id',r.id).eq('status','preparing');
      released++;
    } else if(r.status==="processing") {await rpc(client,"finish_ai_request",{p_request:r.id,p_status:"uncertain",p_error:"worker_interrupted"});uncertain++;}
  }catch{pending++;await client.from('ai_requests').update({updated_at:new Date().toISOString()}).eq('id',r.id);}
  return {completed,released,uncertain,pending};
}

/** Separate sweep: failures in notifications or other resources cannot starve it. */
export async function releaseStaleAiReservations(client: SupabaseClient) {
  let released = 0, credits = 0, review = 0, failures = 0;
  let cursor: { id: string; updated_at: string } | undefined;
  // Keyset pagination survives rows disappearing after release and does not let
  // old review-only cases occupy the first page forever.
  for (let page = 0; page < 10; page++) {
    let query = client.from('ai_requests').select('id,updated_at')
      .eq('status', 'uncertain').eq('execution_kind', 'generation')
      .is('result_snapshot', null).gt('reserved_credits', 0)
      .lt('updated_at', new Date(Date.now() - 24 * 60 * 60000).toISOString())
      .order('updated_at').order('id').limit(100);
    if (cursor) query = query.or(`updated_at.gt.${cursor.updated_at},and(updated_at.eq.${cursor.updated_at},id.gt.${cursor.id})`);
    const { data, error } = await query;
    if (error) throw new Error('Não foi possível consultar reservas antigas de IA.');
    for (const row of data ?? []) {
      try {
        const result = await rpc(client, 'release_stale_ai_reservation', { p_request: row.id });
        if (result.released) { released++; credits += Number(result.credits); }
        else review++;
      } catch { failures++; }
    }
    if (!data?.length || data.length < 100) break;
    cursor = data[data.length - 1];
  }
  if (failures) throw new Error(`Conciliação de reservas: ${failures} falhas; ${released} liberadas sem cobrança. Reexecução idempotente necessária.`);
  return { released, credits, review };
}
